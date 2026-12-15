# osGuridoro 1.0.0

## Implementado

- [x] Tauri 2, Rust, WebView2 e SQLite com transações e migração 001.
- [x] Cinco páginas, atalhos, barra recolhível, três opções de tema, redução de movimento e fontes locais.
- [x] Relógio regressivo e crescente, pausa, retomada, recuperação, alarme nativo e sessões livres ou vinculadas.
- [x] Planner em dias úteis, encaixe de 15 minutos, edição precisa, sobreposições, duplicação e categorias.
- [x] Estatísticas derivadas, filtros, histórico, gráficos e sequência configurável.
- [x] Preferências, exportação JSON, backup e restauração com cópia prévia.
- [x] Código de OAuth, sincronização manual e automática, permissões de escrita, conflitos e exclusões com revisão.
- [x] Build de produção e instalador NSIS x64.
 
## Evidências

16 testes Vitest, 2 testes Rust e 3 cenários Playwright no Edge passaram. Os testes cobrem relógio, pausas, recuperação, virada de semana, horários, categorias, sobreposição, agregações, sequência, integridade do backup, sincronização com transporte simulado, alarme e transação SQLite. Os fluxos no navegador exercitam arraste, criação, vínculo, recarga, exclusão, preferências, teclado e conclusão em outra página.

As cinco páginas foram inspecionadas no Edge. [Captura de Foco](Foco.png). A janela nativa da primeira compilação abriu em Foco e criou o SQLite. A versão final foi recompilada após incluir o alarme em Rust e ajustar o manifesto do MinGW.

## Limitações e verificações pendentes

- [ ] Autorizar uma conta e homologar a integração com a API real. Consulte [Google.md](Google.md) para limites de importação e configuração.
- [ ] Executar o instalador em uma instalação limpa do Windows. O pacote não tem assinatura digital. Não foi instalado na máquina do usuário.
- [ ] Testar manualmente os diálogos nativos de backup e restauração, o som e a entrega de notificações em suspensão e segundo plano. Com o programa encerrado, a sessão é recuperada na próxima abertura.
- [ ] Medir CPU e memória durante um dia completo e com bases grandes. O estado passa inteiro pela ponte em cada alteração persistente, sem gravações a cada segundo.
- [ ] Comparar diretamente com as três referências visuais quando disponíveis. Apenas o briefing em texto chegou à pasta de anexos.

Sessões contam no dia local do término. O planejado usa a data da atividade. O realizado semanal inclui as sessões livres em dias úteis. Alterar o fuso do Windows não reescreve datas históricas. A duração personalizada vai de 1 a 999 minutos. Os filtros de Insights aceitam até 366 dias por vez.
