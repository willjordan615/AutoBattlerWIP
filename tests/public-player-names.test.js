import test from 'node:test';
import assert from 'node:assert/strict';
import {publicPlayerName,presentPublicNames} from '../src/browser/public-player-names.js';
test('external agent aliases are stable, ordinary-format and distinct for the existing pair',()=>{
 const a='AI:Haiku01-c021',b='AI:Haiku02-417b';
 const first=publicPlayerName(a),second=publicPlayerName(b);
 assert.match(first,/^[A-Z][a-z]+[A-Z][a-z]+#\d{4}$/);assert.match(second,/^[A-Z][a-z]+[A-Z][a-z]+#\d{4}$/);assert.notEqual(first,second);
 assert.equal(publicPlayerName(a),first);assert.equal(publicPlayerName('MellowHeron#4567'),'MellowHeron#4567');
 assert.equal(publicPlayerName('Bot 3'),'Bot 3');
 assert.equal(publicPlayerName('Hosted by '+a),'Hosted by '+first);
});
test('presentation changes names but preserves seat identifiers, flags and gameplay fields',()=>{
 const raw='AI:Haiku01-c021',alias=publicPlayerName(raw),data={match:{players:[{name:raw,hp:80,squad:[{type:'bruiser'}]}]},agents:[true,false],seat:1,revision:7,arenaHost:{name:raw},profileHandle:'opaque-id'};
 const result=presentPublicNames(structuredClone(data));
 assert.equal(result.match.players[0].name,alias);assert.equal(result.arenaHost.name,alias);assert.deepEqual(result.agents,data.agents);assert.equal(result.seat,1);assert.equal(result.revision,7);assert.equal(result.profileHandle,'opaque-id');assert.equal(result.match.players[0].hp,80);assert.equal(data.match.players[0].name,raw);
});
