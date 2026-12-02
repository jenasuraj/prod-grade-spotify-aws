import { useEffect } from 'react';
import ChartRow from '../../components/charts/ChartRow';
import PlaylistCard from '../../components/playlists/PlaylistCard';
import ArtistCard from '../../components/profile/ArtistCard';
import SongTile from '../../components/songs/SongTile';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchChart } from '../../store/charts/chartsThunks';
import { queuePlayed } from '../../store/player/playerSlice';
import type { ChartName, ChartSong } from '../../types/chart';
import { countOf } from '../../utils/helpers';

const CHARTS: ChartName[] = ['songs', 'genre', 'playlists', 'artists'];

// Four rows on the home page: songs, the top genre and playlists ranked by listening time and
// likes, artists by followers. A row with nothing in it isn't shown
export default function TopCharts() {
  const dispatch = useAppDispatch();
  const { songs, genre, playlists, artists } = useAppSelector((s) => s.charts);
  const playingId = useAppSelector((s) => s.player.current?.id);
  // Page 1 on every visit, so the order and the signed urls are fresh
  useEffect(() => {
    for (const chart of CHARTS) void dispatch(fetchChart({ chart, page: 1 }));
  }, [dispatch]);
  const rowOf = (
    chart: ChartName,
    { loading, nextPage }: { loading: boolean; nextPage: number | null },
  ) => ({
    loading,
    hasMore: nextPage !== null,
    onLoadMore: () => {
      if (nextPage) void dispatch(fetchChart({ chart, page: nextPage }));
    },
  });
  // Playing from a row gives the player previous/next through that row
  const songTiles = (list: ChartSong[]) =>
    list.map((song, index) => (
      <SongTile
        key={song.id}
        song={song}
        playing={song.id === playingId}
        onPlay={() => dispatch(queuePlayed({ songs: list, index }))}
      />
    ));

  return (
    <div className="pb-8">
      {songs.items.length > 0 && (
        <ChartRow title="Most loved songs" {...rowOf('songs', songs)}>
          {songTiles(songs.items)}
        </ChartRow>
      )}
      {genre.name && genre.items.length > 0 && (
        <ChartRow eyebrow="Top genre" title={`Best of ${genre.name}`} {...rowOf('genre', genre)}>
          {songTiles(genre.items)}
        </ChartRow>
      )}
      {playlists.items.length > 0 && (
        <ChartRow title="Most loved playlists" {...rowOf('playlists', playlists)}>
          {playlists.items.map((playlist) => (
            <div key={playlist.id} className="w-44 shrink-0">
              <PlaylistCard playlist={playlist} />
            </div>
          ))}
        </ChartRow>
      )}
      {artists.items.length > 0 && (
        <ChartRow title="Most followed artists" {...rowOf('artists', artists)}>
          {artists.items.map((artist) => (
            <ArtistCard
              key={artist.name}
              person={artist}
              caption={countOf(artist.followers, 'follower')}
            />
          ))}
        </ChartRow>
      )}
    </div>
  );
}
