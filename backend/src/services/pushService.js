import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';

let vapidKeys = null;
let initialized = false;

export function initWebPush() {
  if (initialized) return vapidKeys;
  initialized = true;

  if (env.vapidPublicKey && env.vapidPrivateKey) {
    vapidKeys = {
      publicKey: env.vapidPublicKey,
      privateKey: env.vapidPrivateKey,
    };
  } else {
    // Auto-generate ephemeral VAPID keys for zero-config local dev & demos
    vapidKeys = webpush.generateVAPIDKeys();
    console.log('[push] generated temporary VAPID keys (set VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY in .env for persistence)');
  }

  webpush.setVapidDetails(env.vapidSubject, vapidKeys.publicKey, vapidKeys.privateKey);
  return vapidKeys;
}

export function getVapidPublicKey() {
  return initWebPush().publicKey;
}

export async function sendWicketPushNotifications(matchId, ball) {
  try {
    initWebPush();
    const subs = await PushSubscription.find({ matchId }).lean();
    if (subs.length === 0) return { sent: 0 };

    const score = `${ball.snapshot?.runs ?? 0}/${ball.snapshot?.wickets ?? 0} (${ball.snapshot?.overs ?? '0.0'} ov)`;
    const payload = JSON.stringify({
      title: `WICKET! ${ball.battingTeam} ${score}`,
      body: `${ball.dismissedPlayer || ball.striker} out (${ball.wicketType || 'caught'}) b ${ball.bowler}`,
      url: `/matches/${matchId}`,
      tag: `wicket-${matchId}-${ball.seq}`,
    });

    const results = await Promise.allSettled(
      subs.map((sub) =>
        webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload,
          { TTL: 60 }
        )
      )
    );

    const staleEndpoints = [];
    let sent = 0;
    results.forEach((res, i) => {
      if (res.status === 'fulfilled') {
        sent += 1;
      } else if (res.reason?.statusCode === 404 || res.reason?.statusCode === 410) {
        staleEndpoints.push(subs[i].endpoint);
      }
    });

    if (staleEndpoints.length > 0) {
      await PushSubscription.deleteMany({ endpoint: { $in: staleEndpoints } });
    }
    return { sent };
  } catch (err) {
    console.warn('[push] wicket notification dispatch failed:', err.message);
    return { sent: 0 };
  }
}
