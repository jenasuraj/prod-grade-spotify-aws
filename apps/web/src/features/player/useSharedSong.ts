import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useAppDispatch } from '../../store';
import { playSharedSong } from '../../store/player/playerThunks';

/** /?shareId=<songId> puts that song in the player: from a shared link, or a notification */
export const useSharedSong = () => {
  const dispatch = useAppDispatch();
  const [params, setParams] = useSearchParams();
  const shareId = params.get('shareId');
  useEffect(() => {
    if (!shareId) return;
    void dispatch(playSharedSong(shareId));
    // Out of the url once picked up, so a reload doesn't start the song over
    setParams(
      (current) => {
        current.delete('shareId');
        return current;
      },
      { replace: true },
    );
  }, [dispatch, shareId, setParams]);
};
