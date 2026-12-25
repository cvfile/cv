// aiClient builds the AiConnect client that every island of a page shares. The client answers through the AI
// Wallet extension, or through a web sign in (OpenRouter, or the TensorPass plan with cvfile.org's public site
// key) that returns to /aiconnect/callback/. With the site key, the client tells TensorPass once a page load that
// the page loaded, so the TensorPass app's Explore can list cvfile.org. The site key also gives a visitor signed in
// to nothing 3 free answers in 24 hours from TensorPass.

import { AiConnect } from '@tensorpass/aiconnect';
import { PUBLIC_TENSORPASS_SITE_KEY } from 'astro:env/client';

export const SIGN_IN_CALLBACK = '/aiconnect/callback/';

let client: AiConnect | null = null;

export function aiClient(): AiConnect {
  client ??= new AiConnect({ siteKey: PUBLIC_TENSORPASS_SITE_KEY, signInCallback: SIGN_IN_CALLBACK });
  return client;
}
