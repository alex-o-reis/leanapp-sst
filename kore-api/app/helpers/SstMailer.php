<?php

require_once __DIR__ . '/../../kore/Model.php';

/**
 * Helper de envio de e-mail para o LeanApp SST.
 * Utiliza sockets SMTP nativos do PHP (TLS/STARTTLS/SSL + AUTH LOGIN) quando configurado,
 * ou opera em modo simulado auditável quando nenhum servidor SMTP foi configurado.
 */
class SstMailer
{
    /**
     * Carrega a configuração SMTP do banco (ou fallback do .env) com opção de mascarar senha.
     */
    public static function obterConfigSmtp(bool $mascararSenha = true): array
    {
        $row = null;
        try
        {
            $row = Model::query("SELECT * FROM sst_config_smtp WHERE id = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC);
        }
        catch (Throwable $e)
        {
            $row = null;
        }

        $envHost = (string) (getenv('SMTP_HOST') ?: '');
        $envPort = (int) (getenv('SMTP_PORT') ?: 587);
        $envSec  = strtolower((string) (getenv('SMTP_SECURE') ?: 'tls'));
        $envUser = (string) (getenv('SMTP_USER') ?: '');
        $envPass = (string) (getenv('SMTP_PASS') ?: '');
        $envFrom = (string) (getenv('SMTP_FROM') ?: $envUser);

        $cfg = [
            'ativo'           => $row ? (int) ($row['ativo'] ?? 0) : ($envHost !== '' ? 1 : 0),
            'smtp_host'       => $row ? (string) ($row['smtp_host'] ?? '') : $envHost,
            'smtp_port'       => $row ? (int) ($row['smtp_port'] ?? 587) : $envPort,
            'smtp_seguranca'  => $row ? strtolower((string) ($row['smtp_seguranca'] ?? 'tls')) : $envSec,
            'smtp_usuario'    => $row ? (string) ($row['smtp_usuario'] ?? '') : $envUser,
            'smtp_senha'      => $row ? (string) ($row['smtp_senha'] ?? '') : $envPass,
            'remetente_email' => $row ? (string) ($row['remetente_email'] ?? '') : $envFrom,
            'remetente_nome'  => $row ? (string) ($row['remetente_nome'] ?? 'LeanApp SST') : 'LeanApp SST'
        ];

        $hasSenha = $cfg['smtp_senha'] !== '';
        $cfg['configurado'] = ($cfg['ativo'] === 1 && trim($cfg['smtp_host']) !== '' && trim($cfg['remetente_email']) !== '');

        if ($mascararSenha)
        {
            $cfg['has_senha'] = $hasSenha;
            $cfg['smtp_senha'] = '';
        }

        return $cfg;
    }

    /**
     * Envia um e-mail via SMTP autenticado ou retorna modo 'simulado' caso não configurado.
     */
    public static function enviar(string $paraEmail, string $paraNome, string $assunto, string $corpoHtml, string $corpoTexto = ''): array
    {
        $cfg = self::obterConfigSmtp(false);
        if (!$cfg['configurado'])
        {
            return [
                'modo_envio' => 'simulado',
                'ok' => true,
                'erro' => null
            ];
        }

        try
        {
            self::enviarViaSocketSmtp($cfg, $paraEmail, $paraNome, $assunto, $corpoHtml, $corpoTexto);
            return [
                'modo_envio' => 'smtp',
                'ok' => true,
                'erro' => null
            ];
        }
        catch (Throwable $e)
        {
            return [
                'modo_envio' => 'erro',
                'ok' => false,
                'erro' => $e->getMessage()
            ];
        }
    }

    /**
     * Implementação leve de cliente SMTP em PHP puro (STARTTLS, SSL ou plain + AUTH LOGIN).
     */
    private static function enviarViaSocketSmtp(array $cfg, string $paraEmail, string $paraNome, string $assunto, string $corpoHtml, string $corpoTexto): void
    {
        $host = trim((string) $cfg['smtp_host']);
        $port = (int) ($cfg['smtp_port'] ?: 587);
        $sec  = strtolower(trim((string) ($cfg['smtp_seguranca'] ?: 'tls')));
        $user = trim((string) $cfg['smtp_usuario']);
        $pass = (string) $cfg['smtp_senha'];
        $fromEmail = trim((string) $cfg['remetente_email']);
        $fromName  = trim((string) ($cfg['remetente_nome'] ?: 'LeanApp SST'));

        $prefix = ($sec === 'ssl') ? 'ssl://' : 'tcp://';
        $errno = 0;
        $errstr = '';
        $ctx = stream_context_create([
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
                'allow_self_signed' => true
            ]
        ]);

        $fp = @stream_socket_client($prefix . $host . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp)
        {
            throw new RuntimeException('Falha ao conectar ao SMTP (' . $host . ':' . $port . '): ' . $errstr);
        }

        stream_set_timeout($fp, 15);
        try
        {
            self::lerResposta($fp, 220);
            self::comando($fp, 'EHLO leanapp-sst.local', 250);

            if ($sec === 'tls')
            {
                self::comando($fp, 'STARTTLS', 220);
                if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT))
                {
                    throw new RuntimeException('Não foi possível iniciar negociação TLS com o servidor SMTP.');
                }
                self::comando($fp, 'EHLO leanapp-sst.local', 250);
            }

            if ($user !== '')
            {
                self::comando($fp, 'AUTH LOGIN', 334);
                self::comando($fp, base64_encode($user), 334);
                self::comando($fp, base64_encode($pass), 235);
            }

            self::comando($fp, 'MAIL FROM:<' . $fromEmail . '>', 250);
            self::comando($fp, 'RCPT TO:<' . $paraEmail . '>', [250, 251]);
            self::comando($fp, 'DATA', 354);

            $boundary = 'leanapp_' . md5(uniqid((string) mt_rand(), true));
            $encodedSubject = '=?UTF-8?B?' . base64_encode($assunto) . '?=';
            $encodedFrom = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
            $encodedTo = $paraNome !== '' ? ('=?UTF-8?B?' . base64_encode($paraNome) . '?= <' . $paraEmail . '>') : ('<' . $paraEmail . '>');
            $textoFallback = $corpoTexto !== '' ? $corpoTexto : strip_tags($corpoHtml);

            $headers = [
                'Date: ' . date('r'),
                'From: ' . $encodedFrom . ' <' . $fromEmail . '>',
                'To: ' . $encodedTo,
                'Subject: ' . $encodedSubject,
                'MIME-Version: 1.0',
                'Content-Type: multipart/alternative; boundary="' . $boundary . '"'
            ];

            $body = implode("\r\n", $headers) . "\r\n\r\n" .
                '--' . $boundary . "\r\n" .
                "Content-Type: text/plain; charset=UTF-8\r\n" .
                "Content-Transfer-Encoding: base64\r\n\r\n" .
                chunk_split(base64_encode($textoFallback)) . "\r\n" .
                '--' . $boundary . "\r\n" .
                "Content-Type: text/html; charset=UTF-8\r\n" .
                "Content-Transfer-Encoding: base64\r\n\r\n" .
                chunk_split(base64_encode($corpoHtml)) . "\r\n" .
                '--' . $boundary . "--\r\n.";

            fwrite($fp, $body . "\r\n");
            self::lerResposta($fp, 250);
            self::comando($fp, 'QUIT', 221);
        }
        finally
        {
            fclose($fp);
        }
    }

    private static function comando($fp, string $cmd, $expectedCode): string
    {
        fwrite($fp, $cmd . "\r\n");
        return self::lerResposta($fp, $expectedCode);
    }

    private static function lerResposta($fp, $expectedCodes): string
    {
        $codes = is_array($expectedCodes) ? $expectedCodes : [$expectedCodes];
        $resp = '';
        while (($line = fgets($fp, 515)) !== false)
        {
            $resp .= $line;
            if (strlen($line) < 4 || $line[3] !== '-')
            {
                break;
            }
        }
        $code = (int) substr(trim($resp), 0, 3);
        if (!in_array($code, $codes, true))
        {
            throw new RuntimeException('Resposta SMTP inesperada (' . $code . '): ' . trim($resp));
        }
        return $resp;
    }
}
