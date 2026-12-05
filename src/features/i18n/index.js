import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';

const STRINGS = {
  'nav.explore': {en: 'Explore', zh: '浏览'},
  'nav.notes': {en: 'Course Notes', zh: '课程笔记'},
  'nav.tools': {en: 'Tools', zh: '工具'},
  'nav.submit': {en: 'Submit', zh: '提交'},

  'home.eyebrow': {en: 'A student-led, open-source collection', zh: '由学生发起、开源共享的课程笔记库'},
  'home.intro1': {en: 'Notes worth sharing.', zh: '值得分享的笔记。'},
  'home.intro2': {en: 'Knowledge worth building together.', zh: '值得一起积累的知识。'},
  'home.notes': {en: 'Explore notes', zh: '浏览笔记'},
  'home.tools': {en: 'Tools', zh: '工具'},
  'home.caption': {en: 'Westlake University', zh: '西湖大学'},
  'home.search': {en: 'Search courses, topics, tools…', zh: '搜索课程、主题、工具…'},
  'home.searchHint': {en: 'Open Explore', zh: '进入浏览'},
  'home.shortMath': {en: 'Mathematics', zh: '数学与应用数学'},
  'home.shortMathSub': {en: 'Calculus · Algebra · Analysis', zh: '微积分 · 代数 · 分析'},
  'home.shortChem': {en: 'Chemistry', zh: '化学'},
  'home.shortChemSub': {en: 'Course resources', zh: '课程资源'},
  'home.shortTools': {en: 'Tools', zh: '工具'},
  'home.shortToolsSub': {en: 'AI · Plugins · Apps', zh: 'AI · 插件 · 应用'},
  'home.collection': {en: 'Explore the collection', zh: '开始浏览'},
  'home.collectionSub': {en: 'Shared by students. Open to everyone.', zh: '同学共享，向所有人开放。'},
  'home.destNotes': {en: 'Course Notes', zh: '课程笔记'},
  'home.destNotesDesc': {en: 'Browse notes by subject and course.', zh: '按学科与课程浏览笔记。'},
  'home.destTools': {en: 'Tools', zh: '工具'},
  'home.destToolsDesc': {en: 'Browse tools for study and research.', zh: '浏览学习与研究用的工具。'},
  'contributors.title': {en: 'Contributors', zh: '贡献者'},
  'contributors.sub': {en: 'The people behind our shared notes.', zh: '这些笔记背后的人。'},
  'contributors.link': {en: 'Explore their notes', zh: '看他们的笔记'},
  'maintainers.title': {en: 'Website design & maintenance', zh: '网站设计与维护'},
  'maintainers.sub': {en: 'The site, the index, and the MCP server.', zh: '站点、索引与 MCP 服务。'},
  'maintainers.link': {en: 'Use the index with your own agent', zh: '用自己的 Agent 使用索引'},

  'explore.search': {en: 'Search courses, topics, or tools…', zh: '搜索课程、主题或工具…'},
  'explore.type': {en: 'Type', zh: '类型'},
  'explore.subject': {en: 'Subject', zh: '学科'},
  'explore.course': {en: 'Course', zh: '课程'},
  'explore.all': {en: 'All', zh: '全部'},
  'explore.allCourses': {en: 'All courses', zh: '全部课程'},
  'explore.notes': {en: 'Course Notes', zh: '课程笔记'},
  'explore.tools': {en: 'Tools', zh: '工具'},
  'explore.showing': {en: 'showing the first', zh: '先显示前'},
  'explore.none': {en: 'Nothing matches those filters.', zh: '没有匹配的结果。'},

  'path.placeholder': {en: 'e.g. I want to build a mathematics foundation', zh: '例如：我想补一下数学基础'},
  'path.submit': {en: 'Get a path', zh: '给我一条路径'},
  'path.empty': {en: 'No path matched. Try different wording, or browse', zh: '没有匹配的路径。换个说法，或者直接去'},
  'path.related': {en: 'Maybe related', zh: '可能相关'},
  'path.relatedSub': {en: 'No ready-made path, but these are closest to what you described.', zh: '没有现成路径，这些与你描述的更接近。'},

  'prompt.direction': {en: 'Direction', zh: '方向'},
  'prompt.year': {en: 'Year', zh: '年级'},
  'prompt.goal': {en: 'Goal', zh: '目标'},
  'prompt.copy': {en: 'Copy prompt', zh: '复制提示词'},
  'prompt.copied': {en: 'Copied', zh: '已复制'},
  'prompt.note': {en: 'paste it into the assistant you already use', zh: '粘贴到你常用的助手'},
  'prompt.resources': {en: 'resources', zh: '条资源'},

  'mcp.agent': {en: 'Agent', zh: '客户端'},
  'mcp.hint': {en: 'npx downloads the package on first run - no clone, no install step. If your client is not listed, it almost certainly accepts the JSON form above.', zh: 'npx 会在首次运行时自动下载包——无需克隆仓库、无需手动安装。如果客户端不在列表里，基本都接受上面的 JSON 配置。'},
  'mcp.windows': {en: 'Windows: if your client cannot spawn npx, wrap the command with cmd /c.', zh: 'Windows：如果客户端无法启动 npx，用 cmd /c 包装命令。'},

  'submit.open': {en: 'Open a submission issue', zh: '打开提交 issue'},
  'submit.copy': {en: 'Copy the template', zh: '复制模板'},
  'submit.copied': {en: 'Copied', zh: '已复制'},

  'rank.title': {en: 'Ranking', zh: '榜单'},
  'rank.note': {en: 'By GitHub stars', zh: '按 GitHub 星标'},

  'footer.index': {en: 'Index', zh: '索引'},
  'footer.legal': {en: 'Legal', zh: '法律'},
  'footer.community': {en: 'Community', zh: '社区'},
};


// Docusaurus renders some strings at build time and cannot read React context.
// These exact-phrase swaps cover that chrome; they never touch page copy.
const THEME_PAIRS = [
  ['Edit this page', '编辑此页'],
  ['On this page', '本页内容'],
  ['Previous', '上一篇'],
  ['Next', '下一篇'],
  ['Index', '索引'],
  ['Legal', '法律'],
  ['Community', '社区'],
  ['Explore', '浏览'],
  ['Course Notes', '课程笔记'],
  ['Submit', '提交'],
  ['Tools', '工具'],
  ['Legal & Safety', '法律与安全'],
  ['Terms of Use', '使用条款'],
  ['Privacy Policy', '隐私政策'],
  ['Copyright', '版权'],
  ['Takedown', '侵权处理'],
  ['Security', '安全'],
  ['Community Hub', '社区中心'],
  ['Join the Organization', '加入组织'],
  ['Overview', '概览'],
  ['Assistants', '助手与 Agent'],
  ['AI Tools', 'AI 工具'],
  ['Plugins', '插件'],
  ['Apps', '应用'],
  ['Mathematics', '数学与应用数学'],
  ['Physics', '物理学'],
  ['Chemistry', '化学'],
  ['Biological Sciences', '生物科学'],
  ['Materials Science', '材料科学与工程'],
  ['Electronic Information', '电子信息工程'],
  ['Artificial Intelligence', '人工智能'],
  ['Clinical Medicine', '临床医学'],
  ['Language', '语言'],
  ['General Education', '通识'],
  ['Governance', '组织章程'],
  ['Academic Integrity', '学术诚信'],
  ['Contributor Licence', '贡献者许可'],
  ['Disclaimer', '免责声明'],
  ['Name & Affiliation', '名称与关联'],
  ['Notices', '通知与反通知'],
  ['Responsibility', '责任分配'],
  ['Tool Policy', '工具收录'],
  ['Legal & Safety', '法律与安全'],
];



function swapTextNodes(lang) {
  const pairs = lang === 'zh' ? THEME_PAIRS : THEME_PAIRS.map(([en, zh]) => [zh, en]);
  const dict = new Map(pairs);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const raw = node.nodeValue;
    if (!raw) continue;
    const trimmed = raw.replace(/ /g, ' ').trim();
    if (!trimmed) continue;
    if (lang === 'zh' && /^Last updated( on)?/.test(trimmed)) {
      const holder = node.parentElement;
      if (holder) {
        const date = holder.textContent.replace(/Last updated( on)?/, '').trim();
        holder.textContent = date ? `最后更新于 ${date}` : '最后更新于';
      }
      continue;
    }
    const hit = dict.get(trimmed);
    if (hit) {
      node.nodeValue = raw.replace(trimmed, hit);
      continue;
    }
    if (lang === 'zh') {

      const items = trimmed.match(/^(\d+)\s+items?$/);
      if (items) node.nodeValue = raw.replace(trimmed, `${items[1]} 项`);
    } else {

      const items = trimmed.match(/^(\d+)\s+项$/);
      if (items) node.nodeValue = raw.replace(trimmed, `${items[1]} items`);
    }
  }
}

const LanguageContext = createContext({lang: 'en', setLang: () => {}, t: (key, fallback) => fallback ?? key});

const STORAGE_KEY = 'westlake-drawer-lang';

export function LanguageProvider({children}) {
  const [lang, setLangState] = useState('en');

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'zh' || stored === 'en') setLangState(stored);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    swapTextNodes(lang);
    const observer = new MutationObserver(() => swapTextNodes(lang));
    observer.observe(document.body, {childList: true, subtree: true});
    return () => observer.disconnect();
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const t = useCallback(
    (key, fallback) => {
      const entry = STRINGS[key];
      if (!entry) return fallback ?? key;
      return entry[lang] ?? entry.en;
    },
    [lang]
  );

  const value = useMemo(() => ({lang, setLang, t}), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  return useContext(LanguageContext);
}
