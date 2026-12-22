import Hero from '../components/home/Hero';
import PurposeSections from '../components/home/PurposeSections';
import CulturalInventorySection from '../components/home/CulturalInventorySection';
import ConsensusNote from '../components/home/ConsensusNote';
import ContributeBand from '../components/home/ContributeBand';

/**
 * Homepage: hero, the three pillars (Discover / Preserve / Understand), the
 * consensus caveat, and the closing invitation.
 */
export default function Home() {
  return (
    <>
      <Hero />
      <div className="rule" aria-hidden="true" />
      <PurposeSections />
      <CulturalInventorySection />
      <div className="rule rule--short" aria-hidden="true" />
      <ConsensusNote />
      <ContributeBand />
    </>
  );
}
