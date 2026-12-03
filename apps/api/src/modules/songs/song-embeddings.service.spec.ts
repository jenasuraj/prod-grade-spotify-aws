import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SongEmbeddingsService } from './song-embeddings.service.js';

// The real model is too slow for unit tests; embed is swapped for a fixed 3-number vector
type Embeddable = { embed: (text: string) => Promise<number[]> };

// $queryRaw and $executeRaw are tagged templates: (sql strings, ...values)
const valuesOf = (call: unknown[]) => call.slice(1);

describe('SongEmbeddingsService', () => {
  let service: SongEmbeddingsService;
  let embed: jest.SpiedFunction<Embeddable['embed']>;
  const songs = { findUnique: jest.fn<(args: unknown) => Promise<unknown>>() };
  const executeRaw = jest.fn<(...args: unknown[]) => Promise<number>>();
  const queryRaw = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SongEmbeddingsService,
        {
          provide: PrismaService,
          useValue: { song: songs, $executeRaw: executeRaw, $queryRaw: queryRaw },
        },
      ],
    }).compile();
    service = module.get(SongEmbeddingsService);
    embed = jest
      .spyOn(service as unknown as Embeddable, 'embed')
      .mockResolvedValue([0.1, -0.2, 0.3]);
  });

  it("embeds the song's title, artist, genres and description, and saves the vector", async () => {
    songs.findUnique.mockResolvedValue({
      title: 'Faded',
      description: 'You are the shadow to my light',
      genres: ['Electronic', 'Hip-hop'],
      user: { name: 'alanwalker' },
    });
    await service.store('s1');
    expect(embed).toHaveBeenCalledWith(
      'Faded. By alanwalker. Genres: Electronic, Hip-hop. You are the shadow to my light',
    );
    expect(valuesOf(executeRaw.mock.calls[0])).toEqual(['[0.1,-0.2,0.3]', 's1']);
  });

  it('leaves out what a song does not have', async () => {
    songs.findUnique.mockResolvedValue({
      title: 'Om',
      description: null,
      genres: [],
      user: { name: 'riya' },
    });
    await service.store('s1');
    expect(embed).toHaveBeenCalledWith('Om. By riya');
  });

  it('a song deleted before its embedding is ready is skipped', async () => {
    songs.findUnique.mockResolvedValue(null);
    await service.store('gone');
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('nearest returns up to k song ids within the distance cutoff, closest first', async () => {
    queryRaw.mockResolvedValue([{ id: 'b' }, { id: 'a' }]);
    expect(await service.nearest('sunset songs', 3)).toEqual(['b', 'a']);
    expect(embed).toHaveBeenCalledWith('sunset songs');
    const values = valuesOf(queryRaw.mock.calls[0]);
    expect(values).toContain('[0.1,-0.2,0.3]');
    expect(values).toContain(0.75);
    expect(values.at(-1)).toBe(3);
  });
});
