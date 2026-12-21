import { useEffect, useState } from "react";
import { getHistory,  type HistoryResponse } from "../api.ts";
import { formatDuration, formatPlayedAt } from "../format.ts";

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryResponse["items"]>([]);
  const [nextBefore, setNextBefore] = useState<HistoryResponse["nextBefore"]>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    getHistory(null)
      .then((response) => {
        setItems(response.items);
        setNextBefore(response.nextBefore);
        setStatus("ready");
      })
      .catch((error) => {
        setStatus("error");
        console.error(error)
      });
  }, []);

  async function handleLoadMore() {
  if (nextBefore === null) return;
  setIsLoadingMore(true);

  try {
    const page = await getHistory(nextBefore);

    setItems((previous) => [...previous, ...page.items])

setNextBefore(page.nextBefore)
  } catch (error) {
    console.error(error)
    alert("Error!!!!")
  } finally {
setIsLoadingMore(false)
  }
}

if (status === "loading") return <p>Loading</p>;
if (status === "error") return <p>Error</p> ;
if (items.length === 0) return <p>No listenings yet  </p>;

return(
    <>
     <ul>
    {items.map((item) => (
      <li 
      key={item.playedAt}>
      {item.imageUrl && <img src={item.imageUrl} alt="" width={128} height={128} />} <br/>
      {item.trackName} <br/>
      {item.artists.join(", ")} <br/>
      {item.albumName} <br/>
      {formatPlayedAt(item.playedAt)} <br/>
      {formatDuration(item.durationMs)} <br/>
      </li>
    ))}
  </ul>

  {nextBefore !== null && (<button type="button" onClick={handleLoadMore} disabled={isLoadingMore}>
  {isLoadingMore ? "Loading" : "More"}
</button>)}

  </>



)
}
