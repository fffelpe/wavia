import {discover} from '../gateway/concerts.cjs';
import {cities} from '../src/beta/cities.js';

// Only canonical cities, no user location, preferences, tokens or identifiers sent to providers.
export async function radar(payload,env,hash,{query,verifiedMember,reply,approved}){
 if(!payload||Array.isArray(payload)||typeof payload!=='object'||
    Object.keys(payload).length!==1||!cities.includes(payload.city))
   return reply('invalid_request',400);
 const member=await verifiedMember(env,hash);
 if(!member)return reply('blocked',403);
 if(env.WAVIA_BETA_RADAR_ENABLED!=='true'||
    ![env.TICKETMASTER_API_KEY,env.EVENTIM_FEED_URL,env.INGRESSO_FEED_URL].some(Boolean))
   return reply('disabled',503);
 // Persistent, atomic cooldown across Workers and concurrent requests. No search data stored.
 const reserved=await query(env,`INSERT INTO beta_radar_quota(member_id,next_allowed_at)
  SELECT member_id,unixepoch()+15 FROM beta_eligible WHERE session_hash=? AND `+approved+`
  ON CONFLICT(member_id) DO UPDATE SET next_allowed_at=excluded.next_allowed_at
  WHERE beta_radar_quota.next_allowed_at<=unixepoch()
  RETURNING member_id`,hash);
 if(!reserved)return await verifiedMember(env,hash)?reply('rate_limited',429):reply('blocked',403);
 const data=await discover(payload.city,null,env);
 // A slow supplier must not return data after logout, seat expiry or manual revocation.
 if(await verifiedMember(env,hash)!==member)return reply('blocked',403);
 return reply('ok',200,data);
}
