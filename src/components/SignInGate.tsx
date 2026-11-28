import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Loader2, AlertCircle, BookmarkCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

const HERO_IMAGE = '/src/assets/images/hero_curated_shelf_1795849443074.jpg';

const SHOWCASE_CARDS = [
  {
    image: '/src/assets/images/collection_wardrobe_carry_1795849443834.jpg',
    alt: 'Curated knitwear, leather cardholder, and sunglasses flat-lay',
    kicker: 'Automatic Link Previews',
    title: 'Capture Photos & Store Details',
    desc: 'Paste a link from Amazon, Flipkart, Myntra, Etsy, or any boutique and automatically pull its product photo alongside your size and gift notes.',
  },
  {
    image: '/src/assets/images/collection_home_objects_1795849442965.jpg',
    alt: 'Sculptural ceramic vase, brass lamp, and hardcover books on plaster shelf',
    kicker: 'Custom Collections',
    title: 'Organize by Room, Wardrobe, or Season',
    desc: 'Group saved finds into dedicated folders and filter instantly by store, priority level, or purchase status without cluttered feeds.',
  },
  {
    image: '/src/assets/images/collection_tech_audio_1795849442674.jpg',
    alt: 'Minimalist wireless headphones, espresso cup, and mechanical watch on walnut desk',
    kicker: 'Cloud Sync & Backup',
    title: 'Never Lose a Wishlist Item Again',
    desc: 'Every product link syncs privately to your account in real time, with one-click JSON export and restore whenever you want an offline copy.',
  },
];

export const SignInGate: React.FC = () => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heroBroken, setHeroBroken] = useState(false);
  const [brokenCards, setBrokenCards] = useState<Record<string, boolean>>({});

  const handleGoogleSignIn = async () => {
    if (signingIn) return;
    setError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed before completing.');
      } else {
        setError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1320px] px-6 py-12 sm:py-16">
      <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold tracking-wide text-[#E6CFD4]">
            Private Shopping Archive
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.1] text-[#FAF5F0] text-balance sm:text-6xl">
            Keep every favorite product link in one quiet vault.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E4CFD3]">
            Stop losing items across dozens of shopping apps and open browser tabs. Paste links from any storefront to pull their product photos, record price notes, and organize collections.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-6 flex max-w-md items-start gap-2.5 rounded-lg border border-[#FAF5F0]/25 bg-[#2B070F] px-4 py-3 text-xs text-[#FAD2DA]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F5B7C2]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 rounded-lg bg-[#FAF5F0] px-6 py-3 text-sm font-semibold text-[#3A0C16] transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {signingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Connecting Vault...</span>
                </>
              ) : (
                <span>Continue with Google</span>
              )}
            </button>
            <span className="text-xs text-[#DFC8CC]">
              Private cloud sync · JSON backup included
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] p-2.5 shadow-xl">
            <div className="relative h-full w-full overflow-hidden rounded-lg bg-[#EFE6DD]">
              {!heroBroken ? (
                <img
                  src={HERO_IMAGE}
                  alt="Curated leather bag, amber fragrance bottle, and brass timepiece arranged on travertine and deep burgundy velvet"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroBroken(true)}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3ECE5] to-[#E5D7D3] p-8 text-center">
                  <BookmarkCheck className="h-10 w-10 text-[#5A1424]" aria-hidden="true" />
                  <p className="mt-3 font-display text-2xl font-semibold text-[#26070E]">
                    ShelfKeep Archive
                  </p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#26070E]/75 via-[#26070E]/10 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-[#FAF5F0]">
                <span className="font-medium">Curated across Amazon, Myntra, Etsy &amp; boutiques</span>
                <span className="hidden font-mono text-[11px] text-[#E6CFD4] sm:inline">
                  Auto-Image Capture
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-7 md:grid-cols-3">
        {SHOWCASE_CARDS.map((card) => (
          <article
            key={card.title}
            className="flex flex-col overflow-hidden rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] shadow-md"
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE6DD]">
              {!brokenCards[card.title] ? (
                <img
                  src={card.image}
                  alt={card.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenCards((prev) => ({ ...prev, [card.title]: true }))}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F3ECE5] to-[#E5D7D3]">
                  <BookmarkCheck className="h-8 w-8 text-[#5A1424]" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs font-medium text-[#6E454E]">{card.kicker}</p>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[#26070E]">
                {card.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#63424A]">
                {card.desc}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
