# Plano de implementação
1. Conferir anexos, ferramentas e disco. O repositório veio vazio e o anexo contém somente texto.
2. Definir fronteiras nativas, domínio e persistência. Validar dependências e versões.
3. Sistema visual e janela. Comparar o relógio centralizado com um alinhamento de revista.
4. SQLite, migração e recuperação. Verificar gravação e rollback.
5. Foco e relógio, agenda e vínculo. Testar timestamps, encaixe, sobreposição e navegação.
6. Estatísticas e consistência. Validar viradas de semana e dias opcionais.
7. Google e preferências. Testar conflitos com transporte isolado.
8. Testar interface, revisar capturas, reduzir trabalho em repouso e empacotar para Windows x64.

## Direção visual
Papel #F4F2ED, tinta #111111, vermelho #D91818 e sombra #A51010. No escuro, fundo #0C0C0C e texto #F5F3EF. Inter variável para marca, números e leitura, Caveat para o gesto manuscrito e Space Mono para índices.
```
marca      | 01 / FOCO                       data
menu       |           modos
           |        [25] : [00]
           |          presets
           |       tarefa e ação
rodapé     | progresso do dia         assinatura
```
A composição central dá mais largura ao mecanismo. Em vez de um título gigante competindo com a hora, usar a frase editorial no rodapé. Duas lâminas vermelhas com dobradiças, corte e textura de impressão fazem do próprio relógio o pôster.
