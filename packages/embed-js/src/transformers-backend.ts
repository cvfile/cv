/**
 * transformers.js backend (browser + Node + Bun via @huggingface/transformers).
 *
 * Loads the model lazily and reuses the pipeline across calls. Models are
 * cached on disk by transformers.js itself (HF cache layout).
 */

import { pipeline, env } from '@huggingface/transformers';
import type { EmbeddingBackend, EmbeddingBackendOptions, EmbeddingMatrix } from './types.js';

type Pooling = 'cls' | 'mean';

interface TransformersBackendOptions extends EmbeddingBackendOptions {
  /** Override the weights' precision. Defaults to fp32 for closest fidelity. */
  dtype?: 'fp32' | 'fp16' | 'q8' | 'q4';
  /** Force a backend device (e.g. 'cpu', 'gpu', 'wasm'). Defaults to auto. */
  device?: 'cpu' | 'gpu' | 'wasm' | 'webgpu';
  /** Allow remote model downloads. true by default. */
  allowRemoteModels?: boolean;
  /** How token vectors become one vector. Defaults to the method the model was trained with. */
  pooling?: Pooling;
}

interface FeatureTensor {
  data: Float32Array;
  dims: number[];
}

type FeatureExtractor = (texts: string[], opts: { pooling: Pooling; normalize: boolean }) => Promise<FeatureTensor>;

/**
 * BGE-M3 differs from the defaults of transformers.js in two ways: its
 * sentence vector is the CLS token (1_Pooling/config.json of BAAI/bge-m3), and
 * its fp32 weights are in a second file, `model.onnx_data`.
 */
const BGE_M3_MODELS = new Set(['BAAI/bge-m3', 'Xenova/bge-m3']);

export function createTransformersBackend(opts: TransformersBackendOptions): EmbeddingBackend {
  if (opts.allowRemoteModels === false) {
    env.allowRemoteModels = false;
  }
  const pooling = opts.pooling ?? (BGE_M3_MODELS.has(opts.model) ? 'cls' : 'mean');
  let extractor: Promise<FeatureExtractor> | null = null;
  let resolvedDimension: number | null = null;

  const backend: EmbeddingBackend = {
    model: opts.model,
    modelRevision: opts.modelRevision ?? 'main',
    metric: opts.metric ?? 'cosine',
    normalized: true,
    async embed(texts: string[]): Promise<EmbeddingMatrix> {
      if (texts.length === 0) {
        return { vectors: [], dimension: opts.dimension ?? 0 };
      }
      extractor ??= loadExtractor(opts);
      // The hosted tokenizers drop surrounding blank lines, while transformers.js makes a token of them.
      const inputs = texts.map((text) => text.trim());
      const matrix = toMatrix(await (await extractor)(inputs, { pooling, normalize: true }), texts.length);
      if (resolvedDimension !== null && resolvedDimension !== matrix.dimension) {
        throw new Error(`Model emitted inconsistent dimension: had ${resolvedDimension}, now ${matrix.dimension}`);
      }
      resolvedDimension = matrix.dimension;
      return matrix;
    },
  };
  if (opts.dimension !== undefined) backend.dimension = opts.dimension;
  return backend;
}

async function loadExtractor(opts: TransformersBackendOptions): Promise<FeatureExtractor> {
  const dtype = opts.dtype ?? 'fp32';
  const modelOpts: Record<string, unknown> = { dtype };
  if (opts.modelRevision !== undefined) modelOpts.revision = opts.modelRevision;
  if (opts.device !== undefined) modelOpts.device = opts.device;
  if (BGE_M3_MODELS.has(opts.model) && dtype === 'fp32') modelOpts.use_external_data_format = true;
  return (await pipeline('feature-extraction', opts.model, modelOpts as never)) as unknown as FeatureExtractor;
}

function toMatrix(tensor: FeatureTensor, count: number): EmbeddingMatrix {
  const { data, dims } = tensor;
  const dimension = dims[dims.length - 1] as number;
  const vectors = Array.from({ length: count }, (_, i) => data.slice(i * dimension, (i + 1) * dimension));
  return { vectors, dimension };
}
