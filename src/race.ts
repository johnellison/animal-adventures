import { allIds, shuffle } from "./animals";

export const goal = 5;
export const limit = 3;
const rounds = goal + limit - 1;
export type Race = { ids: number[]; answers: number[]; expert: boolean };
export function newRace(expert: boolean): Race {
  return { ids: shuffle(allIds).slice(0, rounds), answers: [], expert };
}
export function result(race: Race) {
  const team = race.answers.filter((id, i) => id === race.ids[i]).length;
  const fox = race.answers.length - team;
  return { team, fox, won: team >= goal, over: team >= goal || fox >= limit };
}
export function restoreRace(data: unknown): Race | undefined {
  const state = data as Race | undefined;
  if (
    !state ||
    typeof state.expert !== "boolean" ||
    !Array.isArray(state.ids) ||
    state.ids.length !== rounds ||
    new Set(state.ids).size !== rounds ||
    !Array.isArray(state.answers) ||
    state.answers.length > rounds ||
    ![...state.ids, ...state.answers].every((i) => allIds.includes(i))
  )
    return;
  if (
    state.answers.length &&
    result({ ...state, answers: state.answers.slice(0, -1) }).over
  )
    return;
  return state;
}
