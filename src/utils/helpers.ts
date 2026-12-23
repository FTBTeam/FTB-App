import Router, {RouterNames} from '@/router';
import appPlatform from '@platform';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

export async function safeNavigate(name: RouterNames, params?: any, query?: any) {
  if (Router.currentRoute.value.name === name) {
    return;
  }
  
  try {
    await Router.push({name, params, query});
  } catch (e) {
    console.warn("Failed to navigate", e);
    // Ignore
  }
}

export async function safeLinkOpen(event: any) {
  event.preventDefault();
  let urlTarget = event.target;

  if (event.target?.tagName !== 'A') {
    // Get the closest parent link
    urlTarget = event.target?.closest('a');
  }

  appPlatform.utils.openUrl(urlTarget.href);
}

// Sizes of various byte amounts
export const kilobyteSize: number = 1024;
export const megabyteSize: number = 1024 * kilobyteSize;
export const gigabyteSize: number = 1024 * megabyteSize;

export const prettyByteFormat = (bytes: number) => {
  if (bytes === 0) return '0B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const formattedValue = parseFloat((bytes / Math.pow(k, i)).toFixed(2));

  return `${formattedValue.toFixed(2)} ${sizes[i]}`;
}

export function computeAspectRatio(width: number, height: number) {
  // Calculate the greatest common divisor of width and height using Euclid's algorithm
  const gcd: any = (a: number, b: number) => (b === 0 ? a : gcd(b, a % b));
  
  const aspectRatioGCD = gcd(width, height);

  // Simplify the aspect ratio
  const simplifiedWidth = width / aspectRatioGCD;
  const simplifiedHeight = height / aspectRatioGCD;
  
  return `${simplifiedWidth}:${simplifiedHeight}`;
}

marked.use({ hooks: {
    postprocess(html) {
      // Add target="_blank" to all links
      const linkRegex = /<a\s+(?:[^>]*?\s+)?href=(["'])(.*?)\1/gi;
      return html.replace(linkRegex, (match) => {
        return match.replace(/<a /, `<a target="_blank" `);
      });
    }
} });

export const sanitizeHtml = (html: string) => {
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
}

export const parseMarkdown = (input: string) => {
  return sanitizeHtml(marked.parse(input, { async: false }));
}

/**
 * Creates a non-cryptographic hash (https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function)
 * @param input the value to hash
 * @return the hashed value
 */
export function fnv1a(input: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}