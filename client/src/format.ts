export function formatDuration(ms: number): string{
    let totalSeconds :any = Math.floor((ms/1000))
    let count = 0
    let result = ""
    while(totalSeconds-60 >=0) {
        totalSeconds -= 60
        count += 1
    }

    totalSeconds = String(totalSeconds).padStart(2, "0")
    result = result + count + ":" + totalSeconds
    
    return result;
}

export function formatPlayedAt(iso: string): string {
  return new Date(iso).toLocaleString("uk-UA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}