import assert from 'node:assert/strict';
import { mergeLastFmProfiles } from '../src/lib/lastfm-merge';
import { trimLastFmTopTracks, toClientLastFmProfile } from '../src/lib/lastfm-tracks';
import { syncAppHeadliners } from '../src/lib/headliners';
import type { AppData, Headliner } from '../src/types';

const profile = {
  name: 'Тест', listeners: 123, playcount: 456, updatedAt: '2026-10-01T00:00:00.000Z',
  tags: [], similarArtists: [], topTracks: [{ name: 'Песня', rank: 1, playcount: 40 }],
};
const stale={...profile,tags:[{name:'Russian'},{name:'rock'}]};
assert.deepEqual(mergeLastFmProfiles([stale])?.tags,[]);
assert.deepEqual(trimLastFmTopTracks(stale).tags,[]);
assert.deepEqual(toClientLastFmProfile(stale).tags,[]);
const artist:Headliner={id:'test',name:'Тест',description:'Тест',imageTint:'#111111',imageUrl:'/already-set.jpg',years:[2027],genres:['Фолк-рок','Рок']};
const updated={...artist,lastfm:profile};
assert.deepEqual(updated.genres,artist.genres); assert.deepEqual(updated.lastfm?.tags,[]);
const normalized=syncAppHeadliners({headliners:[updated],schedule:[],autographs:[]} as unknown as AppData);
assert.deepEqual(normalized.headliners[0].genres,artist.genres);
const cleared={...artist,genres:[]};
assert.deepEqual(cleared.genres,[]);
const duplicate={...artist,id:'same-name',genres:['Металкор']};
const byReference=syncAppHeadliners({headliners:[cleared,duplicate],schedule:[{id:'show',headlinerId:duplicate.id,artist:duplicate.name,date:'2027-07-07'}],autographs:[]} as unknown as AppData);
assert.deepEqual(byReference.headliners.find(a=>a.id===duplicate.id)?.genres,['Металкор']);
assert.deepEqual(byReference.headliners.find(a=>a.id===cleared.id)?.genres,[]);
console.log('Manual genres and existing profile data preserved offline.');
