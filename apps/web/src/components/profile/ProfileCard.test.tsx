import { render, screen } from '@testing-library/react';
import ProfileCard from './ProfileCard';

const stats = [{ label: 'tracks', value: 5 }];

const profile = (premium: boolean) => ({
  name: 'suraj',
  premium,
  avatarUrl: null,
  profile: { displayName: 'Suraj Jena' },
});

describe('ProfileCard', () => {
  it('a Premium profile shows the Premium badge next to its name', () => {
    render(<ProfileCard data={profile(true)} stats={stats} />);
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Suraj Jena' })).toBeInTheDocument();
  });

  it('a free profile has no badge', () => {
    render(<ProfileCard data={profile(false)} stats={stats} />);
    expect(screen.queryByText('Premium')).not.toBeInTheDocument();
  });
});
