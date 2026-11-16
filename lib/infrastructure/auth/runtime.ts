export function supportsAuthRuntime(nodeEnv: string | undefined, vercelEnv: string | undefined) {
  return nodeEnv === 'development' || (nodeEnv === 'production' && vercelEnv === 'production');
}
