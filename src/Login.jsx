import React, { useState } from 'react';
import { supabase } from './supabaseClient';
import { Lock, Mail, Loader2 } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

export default function Login({ aoEsquecerSenha }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);

    const handleLogin = async (e) => {
        if (e && e.preventDefault) {
            e.preventDefault();
        }

        setLoading(true);

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password,
            });

            if (error) throw error;

            // Sucesso! O Supabase gerencia a sessão de forma nativa.
        } catch (error) {
            alert("Erro ao entrar: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        setGoogleLoading(true);

        try {
            const native = Capacitor.isNativePlatform();
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: native
                        ? 'com.checkfrota.app://auth/callback'
                        : `${window.location.origin}/login`,
                    skipBrowserRedirect: native
                }
            });

            if (error) throw error;
            if (native && data?.url) {
                await Browser.open({ url: data.url, presentationStyle: 'popover' });
            }
        } catch (error) {
            console.error('Falha no login com Google:', error);
            alert(`Não foi possível entrar com Google: ${error.message}`);
        } finally {
            setGoogleLoading(false);
        }
    };

    return (
        <div style={styles.pageWrapper} className="login-page">
            <div className="login-visual" aria-hidden="true">
                <div className="login-orbit login-orbit--one" />
                <div className="login-orbit login-orbit--two" />
                <div className="login-car-card">
                    <img src="/CheckFrota02.png" alt="" />
                    <strong>Vistorias inteligentes</strong>
                    <span>Segurança operacional em cada inspeção.</span>
                </div>
            </div>
            <div style={styles.glassCard} className="login-card">

                <div style={styles.logoContainer}>
                    <img
                        src="/CheckFrotas.png"
                        alt="CheckFrota Logo"
                        style={styles.logoImg}
                    />
                </div>

                <div style={styles.headerText}>
                    <p className="login-eyebrow">Bem-vindo ao CheckFrota</p>
                    <h1 className="login-title">Gerencie sua operação com segurança</h1>
                    <p style={styles.subtitle}>Gestão de frotas e vistorias técnicas</p>
                </div>

                <form onSubmit={handleLogin} style={styles.form}>
                    <div style={styles.inputGroup}>
                        <label style={styles.label}>E-mail Institucional</label>
                        <div style={styles.inputWrapper}>
                            <Mail size={18} style={styles.inputIcon} />
                            <input
                                type="email"
                                placeholder="nome@empresa.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                style={styles.input}
                            />
                        </div>
                    </div>

                    <div style={styles.inputGroup}>
                        <div style={styles.labelRow}>
                            <label style={styles.label}>Senha de Acesso</label>
                            <span onClick={aoEsquecerSenha} style={styles.forgotPass}>
                                Esqueceu a senha?
                            </span>
                        </div>
                        <div style={styles.inputWrapper}>
                            <Lock size={18} style={styles.inputIcon} />
                            <input
                                type="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                style={styles.input}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        style={loading ? styles.buttonDisabled : styles.button}
                    >
                        {loading ? (
                            <>
                                <Loader2 size={20} style={styles.spin} />
                                <span>Verificando...</span>
                            </>
                        ) : (
                            "ENTRAR NO SISTEMA"
                        )}
                    </button>
                    <div className="login-divider"><span>ou continue com</span></div>
                    <button
                        type="button"
                        className="google-login-button"
                        disabled={googleLoading || loading}
                        onClick={handleGoogleLogin}
                    >
                        <span className="google-login-icon" aria-hidden="true">G</span>
                        {googleLoading ? 'ABRINDO GOOGLE...' : 'CONTINUAR COM GOOGLE'}
                    </button>
                </form>

                <div style={styles.footer}>
                    <p style={styles.footerText}>© 2026 CheckFrota - v2.5.0</p>
                </div>
            </div>
        </div>
    );
}

const styles = {
    pageWrapper: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        width: '100%',
        backgroundColor: 'var(--app-bg)',
        backgroundImage: 'linear-gradient(135deg, var(--app-bg), var(--surface-soft))',
        padding: '20px',
        boxSizing: 'border-box',
        fontFamily: '"Inter", sans-serif',
    },
    glassCard: {
        backgroundColor: 'var(--surface)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid var(--border)',
        padding: '40px 30px',
        borderRadius: '28px',
        boxShadow: 'var(--shadow-lg)',
        width: '100%',
        maxWidth: '400px',
        position: 'relative',
    },
    logoContainer: {
        display: 'flex',
        justifyContent: 'center',
        marginBottom: '20px',
    },
    logoImg: {
        width: '250px',
        height: 'auto',
        filter: 'drop-shadow(0 18px 12px rgba(108,92,231,0.12))',
    },
    headerText: {
        textAlign: 'center',
        marginBottom: '30px',
    },
    title: {
        margin: '0',
        color: '#fff',
        fontSize: '26px',
        fontWeight: '800',
        letterSpacing: '-0.5px'
    },
    subtitle: {
        margin: '5px 0 0 0',
        color: 'var(--muted)',
        fontSize: '14px',
    },
    form: { width: '100%' },
    inputGroup: { marginBottom: '20px' },
    labelRow: {
        display: 'flex',
        justifyContent: 'space-between',
        marginBottom: '8px',
    },
    label: {
        color: 'var(--text-soft)',
        fontWeight: '600',
        fontSize: '12px',
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
    },
    inputWrapper: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center'
    },
    inputIcon: {
        position: 'absolute',
        left: '14px',
        color: '#718096'
    },
    input: {
        width: '100%',
        padding: '14px 14px 14px 45px',
        borderRadius: '12px',
        backgroundColor: 'var(--input-bg)',
        border: '1px solid var(--border)',
        boxSizing: 'border-box',
        fontSize: '15px',
        color: 'var(--text)',
        outline: 'none',
        transition: 'all 0.2s ease',
    },
    forgotPass: {
        color: 'var(--accent)',
        fontSize: '12px',
        cursor: 'pointer',
        fontWeight: '500'
    },
    button: {
        width: '100%',
        padding: '16px',
        backgroundColor: 'var(--accent)',
        color: '#fff',
        border: 'none',
        borderRadius: '14px',
        fontWeight: '700',
        cursor: 'pointer',
        fontSize: '15px',
        marginTop: '10px',
        boxShadow: '0 12px 24px rgba(108, 92, 231, 0.24)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '10px'
    },
    buttonDisabled: {
        width: '100%',
        padding: '16px',
        backgroundColor: '#4a5568',
        color: '#a0aec0',
        border: 'none',
        borderRadius: '14px',
        cursor: 'not-allowed',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '10px'
    },
    footer: {
        marginTop: '30px',
        textAlign: 'center',
        borderTop: '1px solid rgba(255, 255, 255, 0.05)',
        paddingTop: '20px'
    },
    footerText: {
        color: '#718096',
        fontSize: '11px',
        opacity: 0.8
    },
    spin: {
        animation: 'spin 1s linear infinite',
    }
};