// Héberge les images du statut Discord de Hextech, pour tous les joueurs.
// PUT /<session>-<nom>.jpg : Hextech envoie l'image ; GET /<session>-<nom>.jpg : Discord la télécharge.
// Une seule image par session (la dernière), effacée 30 min après le dernier envoi, donc peu après la partie :
// chaque KDA a son propre nom pour que Discord recharge l'image.
// Un Durable Object par session (lecture immédiate partout dans le monde) et un par adresse IP (quota).
import { DurableObject } from 'cloudflare:workers';

const NAME = /^\/([0-9a-f]{1,8})-[\w-]{1,110}\.jpg$/;
const MAX_BYTES = 96 * 1024; // une image pèse environ 30 Ko
const TTL_MS = 30 * 60 * 1000;
const PER_MINUTE = 12; // envois par adresse IP ; Hextech en fait au plus 6

export class Store extends DurableObject {
  async fetch(req) {
    const s = this.ctx.storage;
    if (new URL(req.url).pathname === '/quota') {
      const minute = Math.floor(Date.now() / 60000);
      const q = (await s.get('quota')) || {};
      const n = q.minute === minute ? q.n + 1 : 1;
      await s.put('quota', { minute, n });
      await s.setAlarm(Date.now() + TTL_MS);
      return new Response(null, { status: n > PER_MINUTE ? 429 : 204 });
    }
    if (req.method === 'PUT') {
      // La session appartient à celui qui l'a ouverte : la clé du premier envoi est exigée ensuite.
      const key = req.headers.get('authorization') || '';
      const owner = await s.get('key');
      if (owner !== undefined && owner !== key) return new Response('refusé', { status: 403 });
      const img = new Uint8Array(await req.arrayBuffer());
      if (img.length > MAX_BYTES) return new Response('trop lourd', { status: 413 });
      if (img[0] !== 0xff || img[1] !== 0xd8) return new Response('image JPEG attendue', { status: 415 });
      await s.put({ key, img });
      await s.setAlarm(Date.now() + TTL_MS);
      return new Response('ok');
    }
    const img = await s.get('img');
    if (!img) return new Response('introuvable', { status: 404 });
    return new Response(img, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(req, env) {
    const m = NAME.exec(new URL(req.url).pathname);
    if (!m) return new Response('introuvable', { status: 404 });
    if (req.method === 'PUT') {
      if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return new Response('trop lourd', { status: 413 });
      const ip = req.headers.get('cf-connecting-ip') || 'inconnue';
      const quota = await env.STORE.get(env.STORE.idFromName('ip:' + ip)).fetch('https://store/quota');
      if (quota.status === 429) return new Response('trop de requêtes', { status: 429 });
    } else if (req.method !== 'GET' && req.method !== 'HEAD') {
      return new Response('méthode refusée', { status: 405 });
    }
    return env.STORE.get(env.STORE.idFromName('session:' + m[1])).fetch(req);
  },
};
