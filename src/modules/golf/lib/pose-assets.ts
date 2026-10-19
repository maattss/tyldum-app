import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";
import { POSE_MODEL, type PoseAssets } from "./pose";

/**
 * MediaPipe's runtime as hashed assets from the npm package (served from tyldum.app and
 * cached for a year), and the model from Google. Kept apart from pose.ts so a test can
 * point the reader at local copies.
 */
export const poseAssets: PoseAssets = { wasmLoaderPath, wasmBinaryPath, modelPath: POSE_MODEL };
