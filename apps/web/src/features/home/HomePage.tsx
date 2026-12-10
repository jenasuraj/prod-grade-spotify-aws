import { useEffect } from 'react';
import ArtistCard from '../../components/profile/ArtistCard';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchFollowing } from '../../store/library/libraryThunks';
import { APP_NAME } from '../../utils/helpers';
import { useSharedSong } from '../player/useSharedSong';
import SearchResults from '../search/SearchResults';
import TopCharts from './TopCharts';

// The middle panel of PanelLayout at /: search results while typing, otherwise who you follow and the charts
export default function HomePage() {
  const dispatch = useAppDispatch();
  useSharedSong();
  const q = useAppSelector((s) => s.search.term).trim();
  const following = useAppSelector((s) => s.library.following);
  useEffect(() => {
    void dispatch(fetchFollowing());
  }, [dispatch]);

  return (
    <>
      <title>{APP_NAME}</title>
      {q ? (
        <SearchResults q={q} />
      ) : (
        <>
          <section className="bg-linear-to-b from-indigo-950/60 to-transparent p-6 pt-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              Artists you follow
            </h2>
            {following && !following.length && (
              <p className="mt-4 text-sm text-neutral-400">
                Follow artists from search and they show up here.
              </p>
            )}
            <div className="no-scrollbar -mx-3 mt-4 flex overflow-x-auto">
              {following?.map((person) => (
                <ArtistCard key={person.name} person={person} />
              ))}
            </div>
          </section>
          <TopCharts />
        </>
      )}
    </>
  );
}
