# osGuridoro*

Aplicativo local de foco e planejamento semanal para Windows 10/11 x64. O instalador está em [out/osGuridoro_1.0.0_x64-setup.exe](out/osGuridoro_1.0.0_x64-setup.exe). A alternativa portátil fica em [out/portatil](out/portatil). Mantenha WebView2Loader.dll junto ao executável. As duas versões usam o mesmo perfil. O runtime Microsoft Edge WebView2 é necessário. A instalação poderá baixar esse runtime se estiver ausente.

## Primeiro uso

Abra o app para iniciar uma sessão livre. Se preferir planejar, crie uma categoria em Ajustes, clique em um horário no Planner e preencha a atividade. Arraste o bloco para movê-lo ou a borda inferior para mudar sua duração. Clique nele para editar, duplicar, concluir ou iniciar o foco. Para marcar como concluída, escolha o status e salve. O tempo de foco sozinho não conclui atividades.

Ctrl + 1 a 5 abre as páginas na ordem da barra. Ctrl + N cria uma atividade. Espaço controla o relógio em Foco. Esc fecha o diálogo. O relógio ativo continua contando entre aberturas. Pause antes de sair para excluir o intervalo em que o app ficar fechado.

O banco é criado em `%LOCALAPPDATA%\com.osguridoro.desktop\osGuridoro.sqlite3`. Em Ajustes, **Criar backup** grava um JSON na subpasta Backups. **Exportar JSON** permite escolher o destino. **Restaurar backup** valida a versão, pede confirmação e cria uma cópia prévia. Os arquivos contêm dados pessoais em texto claro. Guarde-os em lugar privado. O backup não inclui credenciais Google.

## Desenvolvimento

Use Node.js 22.12+ com npm, Rust estável, WebView2 e as [ferramentas de compilação para Windows](https://v2.tauri.app/start/prerequisites/). Em uma cópia nova, rode na raiz em PowerShell.

```powershell
npm.cmd ci
npm.cmd exec tauri dev
```

Na máquina de desenvolvimento original, Rust GNU e MinGW estão isolados em D:\osGuridoro-build. Para usar essa configuração nesta sessão do terminal, rode `. .\scripts\ambiente-local.ps1`. A pasta node_modules desta cópia é uma junção para D. Use npm ci apenas em cópia nova ou após substituir a junção por uma pasta comum. Não há dependência da unidade D no aplicativo distribuído.

```powershell
npm.cmd test
npm.cmd run e2e
cargo test --release --manifest-path src-tauri/Cargo.toml
npm.cmd run desktop
```

O Playwright usa o canal msedge. O comando desktop verifica tipos, gera a interface, compila Rust e cria o NSIS em src-tauri/target/release/bundle/nsis ou sob CARGO_TARGET_DIR. O modo npm run dev serve apenas à revisão web. Ele usa armazenamento do navegador e não acessa o banco do desktop, o cofre ou arquivos locais.

## Documentação

- [Plano e direção de arte](docs/Plano.md)
- [Arquitetura](docs/Arquitetura.md)
- [Google Agenda](docs/Google.md)
- [Checklist, validação e limitações](docs/Checklist.md)
- [Licenças das fontes locais](public/fonts)

A interface usa Inter, Space Mono e Caveat. O arquivo brand.svg contém o símbolo usado para gerar o ícone.
