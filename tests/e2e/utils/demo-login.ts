export function demoLoginPassword(): string {
  const password = process.env.CRM_DEMO_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("请为本地应用和测试进程设置相同的 CRM_DEMO_PASSWORD（至少 12 位）。");
  }
  return password;
}
