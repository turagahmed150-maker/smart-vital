"use client";

import { Pause, Play } from "lucide-react";
import { button } from "@/components/ui/button";
import { USES_API } from "@/lib/mode";
import { useFeed } from "@/stores/feed";

function PauseButton() {
  const running = useFeed((state) => state.running);
  const connected = useFeed((state) => Object.keys(state.patients).length > 0);
  const setRunning = useFeed((state) => state.setRunning);

  return (
    <button
      type="button"
      disabled={!connected}
      onClick={() => setRunning(!running, Date.now())}
      aria-label={running ? "Pause the live feed" : "Resume the live feed"}
      title={running ? "Pause the live feed" : "Resume the live feed"}
      className={button({ intent: "ghost", size: "icon" })}
    >
      {running ? (
        <Pause className="size-[18px]" aria-hidden="true" />
      ) : (
        <Play className="size-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}

export function FeedControl() {
  return USES_API ? null : <PauseButton />;
}
