import { FavTabs } from "../tabs";
import { HistoryGrid } from "./history-grid";

// WF 3.4 · Browsing history: kept in this browser only (see track-view.tsx), so the page just asks for those products' cards.
export default function HistoryPage() {
  return <><FavTabs /><HistoryGrid /></>;
}
