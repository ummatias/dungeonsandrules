import { generateRoom, type RoomRequest } from '../gen/room'

self.onmessage = (e: MessageEvent<RoomRequest>) => {
  self.postMessage({ request: e.data, room: generateRoom(e.data) })
}
