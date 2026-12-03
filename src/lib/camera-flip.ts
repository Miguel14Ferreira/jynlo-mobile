import {Track,type Room} from 'livekit-client';

/**
 * Switch the local camera between front ('user') and back ('environment').
 * react-native-webrtc's applyConstraints keeps the camera the track was opened with on Android
 * (facingMode is fixed when the capturer is created), so a switch has to restart the track:
 * LiveKit opens the other camera and swaps it into the sender without renegotiating.
 */
export async function switchLocalCamera(room:Room,facingMode:'user'|'environment'):Promise<void>{
 const track=room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
 if(!track)throw new Error('no camera track');
 await track.restartTrack({facingMode});
}
