import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../src/auth/client';
export default function Callback() {
 const { code, error_description } = useLocalSearchParams<{code?: string; error_description?: string}>();
 const [message, setMessage] = useState('Concluindo autenticação…');
 useEffect(() => {
 if (code && supabase) void supabase.auth.exchangeCodeForSession(code).then(({error}) => setMessage(error ? error.message : 'Autenticação concluída.'));
 }, [code]);
 return <View style={{padding:40}}><Text>{error_description??(code?message:'Verifique o estado da sua sessão na área Conta.')}</Text><Link href="/">Voltar ao player</Link></View>;
}
