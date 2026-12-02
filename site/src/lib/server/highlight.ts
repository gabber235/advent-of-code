import { createCssVariablesTheme, createHighlighter, type BundledLanguage } from 'shiki';

/** Colors come from `--shiki-*` variables in the page, so the code follows the Aurora palette. */
const theme = createCssVariablesTheme({ name: 'aurora', variablePrefix: '--shiki-' });

/** The language each results `language` names, as shiki knows it. */
const languages: Record<string, BundledLanguage> = {
	kotlin: 'kotlin',
	rust: 'rust',
	go: 'go',
	typescript: 'typescript',
	python: 'python'
};

const highlighter = createHighlighter({ themes: [theme], langs: Object.values(languages) });

/** The code as highlighted HTML, or escaped plain text for a language shiki is not loaded with. */
export async function highlight(code: string, language: string): Promise<string> {
	const lang = languages[language];
	return (await highlighter).codeToHtml(code, { lang: lang ?? 'text', theme: 'aurora' });
}
