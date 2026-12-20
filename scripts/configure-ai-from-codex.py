"""从当前 Codex 配置安全迁移模型、端点和凭据到本平台助手配置。"""

from __future__ import annotations

import json
import os
import tomllib
from pathlib import Path


def main() -> None:
    home = Path.home()
    codex_config_path = home / ".codex" / "config.toml"
    output_path = Path(__file__).resolve().parent.parent / "ai-config.local.json"
    config = tomllib.loads(codex_config_path.read_text(encoding="utf-8"))

    provider_name = config.get("model_provider")
    providers = config.get("model_providers", {})
    provider = providers.get(provider_name)
    if not isinstance(provider, dict):
        raise SystemExit(f"未找到当前 provider：{provider_name!r}")

    api_key = str(provider.get("experimental_bearer_token") or "").strip()
    if not api_key:
        auth_path = home / ".codex" / "auth.json"
        auth = json.loads(auth_path.read_text(encoding="utf-8"))
        api_key = str(auth.get("OPENAI_API_KEY") or "").strip()
    if not api_key:
        raise SystemExit("当前 Codex provider 没有可迁移的凭据")

    base_url = str(provider.get("base_url") or "").rstrip("/")
    model = str(config.get("model") or "").strip()
    wire_api = str(provider.get("wire_api") or "chat").lower()
    if wire_api not in {"chat", "responses"}:
        raise SystemExit(f"暂不支持 wire_api={wire_api!r}")
    if not base_url or not model:
        raise SystemExit("当前 Codex provider 缺少 base_url 或 model")

    payload = {
        "apiKey": api_key,
        "baseUrl": base_url,
        "model": model,
        "wireApi": wire_api,
        "temperature": 0.2,
        "maxTokens": 1200,
    }
    output_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    try:
        os.chmod(output_path, 0o600)
    except OSError:
        pass

    # 只输出不含密钥的迁移结果。
    print(
        json.dumps(
            {
                "sourceProvider": provider_name,
                "baseUrl": base_url,
                "model": model,
                "wireApi": wire_api,
                "apiKeyConfigured": True,
                "output": str(output_path),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
