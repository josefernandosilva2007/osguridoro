# Arquitetura
Host Windows x64 em Rust com Tauri 2 e WebView2 Evergreen. Comandos locais para SQLite, arquivos e OAuth. Tokens no Gerenciador de Credenciais do Windows.
React e TypeScript com Vite. Estado compartilhado em Zustand. Domínio puro para relógio, datas locais, estatísticas e conflitos. Componentes por função. CSS próprio, Pointer Events com captura e gráficos SVG. Vitest e Playwright no Edge.
A unidade de alteração é um estado coerente em transação, com linhas por entidade. O relógio guarda instantes UTC em milissegundos e pausas acumuladas. A agenda usa data civil e minutos locais. O histórico preserva os nomes mesmo após exclusão. Backup lógico versionado sem tokens. Nenhum servidor em produção.
