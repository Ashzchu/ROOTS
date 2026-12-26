import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getStory, useFolkloreVersion } from '../../services/folkloreService';

interface MetaSpec {
  title: string;
  description: string;
  type?: 'website' | 'article';
}

function metaForPath(pathname: string): MetaSpec {
  if (pathname === '/') {
    return {
      title: 'ROOTS — Every Place Has a Story',
      description: 'ROOTS preserves folklore, traditions and cultural identities from communities worldwide.',
    };
  }
  if (pathname.startsWith('/explore')) {
    return {
      title: 'Explore Stories | ROOTS',
      description: 'Navigate the interactive cultural atlas by country, state, district, village, story or contributor.',
    };
  }
  if (pathname.startsWith('/libraries') || pathname.startsWith('/inventory')) {
    return {
      title: 'Story Library | ROOTS',
      description: 'Browse folklore, festivals, traditions, arts, cuisine and oral histories organised across the ROOTS Library.',
    };
  }
  if (pathname.startsWith('/contribute')) {
    return {
      title: 'Contribute a Story | ROOTS',
      description: 'Share a cultural account, tradition or oral history in its original language with your chosen attribution.',
    };
  }
  if (pathname.startsWith('/story/')) {
    const id = decodeURIComponent(pathname.slice('/story/'.length));
    const story = getStory(id);
    if (story) {
      return {
        title: `${story.title} | ROOTS`,
        description: story.summary || `A cultural record from ${story.village}, ${story.country} in ROOTS.`,
        type: 'article',
      };
    }
    return {
      title: 'Folklore Entry | ROOTS',
      description: 'Read a cultural heritage record in the ROOTS atlas.',
      type: 'article',
    };
  }
  if (pathname.startsWith('/sign-in')) {
    return {
      title: 'Sign In | ROOTS',
      description: 'Sign in to manage your saved contributions and drafts on ROOTS.',
    };
  }
  if (pathname.startsWith('/sign-up')) {
    return {
      title: 'Sign Up | ROOTS',
      description: 'Create a contributor account to share cultural stories with ROOTS.',
    };
  }
  if (pathname.startsWith('/forgot-password')) {
    return {
      title: 'Account Help | ROOTS',
      description: 'Account recovery guidance for ROOTS contributors.',
    };
  }
  if (pathname.startsWith('/terms')) {
    return {
      title: 'Terms of Contribution | ROOTS',
      description: 'How ROOTS handles attribution, consent, provenance and community review.',
    };
  }
  if (pathname.startsWith('/privacy')) {
    return {
      title: 'Privacy Policy | ROOTS',
      description: 'What ROOTS stores for accounts, contributions and on-device drafts.',
    };
  }
  return {
    title: 'Page Not Found | ROOTS',
    description: 'The requested ROOTS page could not be found.',
  };
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Keeps document title and social/meta tags accurate on every route without duplicates. */
export default function RouteMeta() {
  const { pathname } = useLocation();
  const catalogueVersion = useFolkloreVersion();

  useEffect(() => {
    const spec = metaForPath(pathname);
    document.title = spec.title;
    setMeta('name', 'description', spec.description);
    setMeta('property', 'og:title', spec.title);
    setMeta('property', 'og:description', spec.description);
    setMeta('property', 'og:type', spec.type ?? 'website');
    setMeta('name', 'twitter:card', 'summary');
  }, [pathname, catalogueVersion]);

  return null;
}
