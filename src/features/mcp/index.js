import React, {useState} from 'react';
import {useLang} from '@site/src/features/i18n';
import styles from './styles.module.css';

const PKG = 'westlake-drawer-mcp';

const AGENTS = [
  {
    id: 'claude',
    label: 'Claude',
    note: 'Claude Code. One command, works in every project.',
    language: 'bash',
    code: 'claude mcp add --scope user westlake-drawer -- npx -y westlake-drawer-mcp',
  },
  {
    id: 'codex',
    label: 'Codex',
    note: 'In ~/.codex/config.toml.',
    language: 'toml',
    code: `[mcp_servers.westlake-drawer]
command = "npx"
args = ["-y", "${PKG}"]`,
  },
  {
    id: 'dsh',
    label: 'DSH',
    note: 'Add to the MCP server list in your DSH settings.',
    language: 'json',
    code: `{
  "mcpServers": {
    "westlake-drawer": {
      "command": "npx",
      "args": ["-y", "${PKG}"]
    }
  }
}`,
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    note: 'In opencode.json (global or per project).',
    language: 'json',
    code: `{
  "mcp": {
    "westlake-drawer": {
      "type": "local",
      "command": ["npx", "-y", "${PKG}"],
      "enabled": true
    }
  }
}`,
  },
  {
    id: 'workbuddy',
    label: 'Workbuddy',
    note: "Use your client's MCP configuration file.",
    language: 'json',
    code: `{
  "mcpServers": {
    "westlake-drawer": {
      "command": "npx",
      "args": ["-y", "${PKG}"]
    }
  }
}`,
  },
  {
    id: 'zcode',
    label: 'Zcode',
    note: "Use your client's MCP configuration file.",
    language: 'json',
    code: `{
  "mcpServers": {
    "westlake-drawer": {
      "command": "npx",
      "args": ["-y", "${PKG}"]
    }
  }
}`,
  },
];

export default function McpSetup() {
  const {t} = useLang();
  const [active, setActive] = useState(AGENTS[0].id);
  const agent = AGENTS.find((item) => item.id === active) ?? AGENTS[0];

  return (
    <div className={styles.setup}>
      <div className={styles.tabs} role="tablist" aria-label="Agent">
        {AGENTS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === active}
            className={`${styles.tab} ${item.id === active ? styles.tabActive : ''}`}
            onClick={() => setActive(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className={styles.note}>{agent.note}</p>
      <pre className={styles.code}><code>{agent.code}</code></pre>
      <p className={styles.hint}>
        {t('mcp.hint')} {t('mcp.windows')}
      </p>
    </div>
  );
}
