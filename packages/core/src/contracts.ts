export type Id = string;
export type Element = 'neutral'|'fire'|'water'|'earth'|'wind'|'ice'|'light'|'shadow';
export type JobId = 'warrior'|'guardian'|'mage'|'healer'|'scout'|'alchemist'|'bard'|'druid';
export type BattleAction =
 | {type:'attack';actorId:Id;targetId:Id}
 | {type:'skill';actorId:Id;skillId:Id;targetIds:Id[]}
 | {type:'item';actorId:Id;itemId:Id;targetId:Id}
 | {type:'defend';actorId:Id}
 | {type:'flee';actorId:Id}
 | {type:'recruit';actorId:Id;targetId:Id;itemId?:Id};
export interface Stats {hp:number;mp:number;attack:number;defense:number;magic:number;resistance:number;speed:number;luck:number}
export interface Actor {instanceId:Id;definitionId:Id;team:'player'|'enemy';level:number;jobId?:JobId;stats:Stats;currentHp:number;currentMp:number;statuses:{id:Id;turns:number}[]}
export interface BattleState {schemaVersion:1;rulesetVersion:string;seed:string;rngState:string;encounterId:Id;round:number;phase:'planning'|'resolving'|'victory'|'defeat'|'escaped';actors:Actor[];pendingActions:BattleAction[];eventIds:string[]}
export interface DomainEvent {id:Id;type:string;payload:Record<string,unknown>}
export interface Result<T> {ok:true;value:T;events:DomainEvent[]}
export interface Failure {ok:false;error:{code:string;message:string}}
export interface GameSave {schemaVersion:1;rulesetVersion:string;contentVersion:string;seed:string;rngState:string;world:{mapId:Id;x:number;y:number;flags:Id[]};party:Actor[];reserve:Actor[];inventory:{itemId:Id;quantity:number}[];quests:{questId:Id;state:string;progress:Record<string,number>}[];playtimeTicks:number}
