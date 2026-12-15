# Integração opcional com Google Agenda

A conexão fica desativada por padrão. O aplicativo local independe desta configuração.

1. No [Google Cloud Console](https://console.cloud.google.com/), crie ou escolha um projeto e ative a Google Calendar API.
2. Em Google Auth Platform, configure o nome, o público e o contato do aplicativo. Para uso externo em modo de teste, inclua sua conta nos usuários de teste.
3. Em Clientes, crie um cliente OAuth do tipo **Aplicativo para computador**. Baixe o JSON e guarde-o fora do repositório. O documento deve conter a chave installed. Não compartilhe esse arquivo.
4. Em Ajustes → Google Agenda, escolha **Conectar com JSON OAuth**, selecione o arquivo e conclua a autorização no navegador do sistema em até três minutos.
5. Marque os calendários e clique em **Sincronizar agora**. Confira a semana no Planner. Para enviar atividades sem vínculo, abra a semana desejada, volte aos Ajustes, escolha um calendário gravável e confirme a exportação.
6. Habilite a sincronização automática apenas após revisar a seleção. Ela roda na abertura, ao recuperar conexão e a cada cinco minutos com o app aberto. Se a autorização expirar, use Reconectar. Desconectar apaga as credenciais locais e os vínculos, preservando as atividades e eventos. Revogue também o acesso na [conta Google](https://myaccount.google.com/connections) se desejar.

## Dados e limites

O fluxo [OAuth para desktop](https://developers.google.com/identity/protocols/oauth2/native-app) usa PKCE S256, state aleatório, navegador do sistema e redirecionamento para 127.0.0.1 em porta efêmera. A conexão local só existe durante a autorização. O refresh token e as credenciais do cliente ficam no Gerenciador de Credenciais do Windows. O access token é temporário em memória.

Os [escopos da API](https://developers.google.com/workspace/calendar/api/auth) são calendar.calendarlist.readonly para listar calendários e calendar.events para ler e editar eventos. A permissão do Google é ampla. O aplicativo restringe a operação aos calendários escolhidos. Não envia sessões, categorias ou estatísticas. Importa título, descrição e horário em dias úteis, no fuso do Windows. Considera a semana selecionada, quatro anteriores e oito posteriores. Verifica individualmente vínculos fora dessa janela. Eventos de dia inteiro, de fim de semana e que atravessam a meia-noite são ignorados, salvo término exatamente às 00h. Séries são tratadas por ocorrência.

Atividades importadas de calendários graváveis passam a ser vinculadas. Alterar título, descrição ou horário poderá atualizar o evento no Google. Para eventos só de leitura, duplique a atividade para criar uma cópia local editável. Para evitar duplicação, o banco exige unicidade por calendário e evento. A exportação usa um ID estável derivado do UUID da atividade.

Cada vínculo guarda a versão local anterior e o [ETag remoto](https://developers.google.com/workspace/calendar/api/guides/version-resources). Uma edição concorrente interrompe a gravação daquele evento até revisão manual. As alterações usam If-Match. Um HTTP 412 exige nova sincronização. Exclusões não são propagadas automaticamente. Se um evento sumir, a revisão manual oferece remover a atividade ou mantê-la desvinculada. Se a atividade sumir, é possível excluir o evento ou restaurar a atividade. Desconectar e importar novamente pode criar cópias de eventos sem vínculo.

## Validação real pendente

Sem credenciais, a suíte exercita o algoritmo com transporte substituído. Para homologação, use um calendário separado, com um único evento de teste, e verifique a ida e volta de edições, a reconexão e ambas as opções dos conflitos antes de habilitar o modo automático na agenda principal.
