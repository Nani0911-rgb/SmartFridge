/** A demóadatok kezelése – csak mock módban létezik (a backendben nincs ilyen végpont). */
export interface DemoDataService {
  /** A bejelentkezett felhasználó hűtőjének, bevásárlólistájának és értesítéseinek visszaállítása a mintaadatokra. */
  reset(): Promise<void>
}
