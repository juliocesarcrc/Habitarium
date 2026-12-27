import type { WebSocket } from "ws";
import { version as v } from "../../shared/src/version.js";

export const maxPayload = 2048;
export function rateWindow() {
	const times: number[] = [];
	return (now = performance.now()) => {
		while (times.length && times[0] <= now - 1000) times.shift();
		if (times.length >= 20) return false;
		times.push(now);
		return true;
	};
}
export function send(ws: WebSocket, msg: object) {
	if (ws.readyState !== 1) return;
	if (ws.bufferedAmount > 512 * 1024) {
		ws.close(1013);
		return;
	}
	ws.send(JSON.stringify({ v, ...msg }));
}
