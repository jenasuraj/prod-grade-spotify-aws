import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

// Runs on this server, no api key: ~25 MB, downloaded once on first use, 384 numbers per text
const MODEL = 'Xenova/all-MiniLM-L6-v2';

// Cosine distance: 0 is the same meaning, 1 unrelated. Further than this isn't a match, so a
// query about nothing in the catalogue finds nothing instead of the least unrelated songs
const MAX_DISTANCE = 0.75;

type Embed = (
  text: string,
  options: { pooling: 'mean'; normalize: boolean },
) => Promise<{ data: Float32Array }>;

type SongText = { title: string; description: string | null; genres: string[]; artist: string };

// "Faded. By alanwalker. Genres: Electronic, Hip-hop. You are the shadow to my light"
const textOf = ({ title, description, genres, artist }: SongText) =>
  [title, `By ${artist}`, genres.length ? `Genres: ${genres.join(', ')}` : '', description ?? '']
    .filter(Boolean)
    .join('. ');

// pgvector's text form, cast with ::vector in the query
const toVector = (values: number[]) => `[${values.join(',')}]`;

/** Everything about song embeddings: computing them, storing them and finding the closest songs */
@Injectable()
export class SongEmbeddingsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SongEmbeddingsService.name);
  private model?: Promise<Embed>;

  constructor(private readonly prisma: PrismaService) {}

  // Songs from before semantic search, or whose embedding failed, are filled in at startup
  onApplicationBootstrap() {
    void this.backfill().catch((err: Error) =>
      this.logger.warn(`Embedding backfill stopped: ${err.message}`),
    );
  }

  /** Computes the song's embedding from its title, artist, genres and description, and saves it */
  async store(songId: string) {
    const song = await this.prisma.song.findUnique({
      where: { id: songId },
      select: { title: true, description: true, genres: true, user: { select: { name: true } } },
    });
    if (!song) return;
    const vector = toVector(await this.embed(textOf({ ...song, artist: song.user.name })));
    await this.prisma.$executeRaw`
      UPDATE songs SET embedding = ${vector}::vector WHERE id = ${songId}`;
  }

  /** Ids of up to k songs closest in meaning to the query, closest first */
  async nearest(query: string, k: number) {
    const vector = toVector(await this.embed(query));
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM songs
      WHERE embedding <=> ${vector}::vector < ${MAX_DISTANCE}
      ORDER BY embedding <=> ${vector}::vector
      LIMIT ${k}`;
    return rows.map(({ id }) => id);
  }

  private async backfill() {
    const missing = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM songs WHERE embedding IS NULL`;
    // One at a time: the model shares this server's CPU with live requests
    for (const { id } of missing) await this.store(id);
    if (missing.length) this.logger.log(`Embedded ${missing.length} songs`);
  }

  private async embed(text: string) {
    // A failed load (e.g. no network for the first download) is retried on the next call
    this.model ??= this.load().catch((err: unknown) => {
      this.model = undefined;
      throw err;
    });
    const { data } = await (await this.model)(text, { pooling: 'mean', normalize: true });
    return Array.from(data);
  }

  // Imported on first use: the library is heavy, and most requests never need it
  private async load() {
    const { pipeline } = await import('@huggingface/transformers');
    return (await pipeline('feature-extraction', MODEL)) as unknown as Embed;
  }
}
