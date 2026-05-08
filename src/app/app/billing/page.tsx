'use client';
import { useEffect, useState } from 'react';

export default function BillingPage(){
  const [msg,setMsg]=useState('Manage your subscription and usage.');
  async function openPortal(){ const res=await fetch('/api/billing-portal',{method:'POST'}); const data=await res.json(); if(!res.ok){setMsg(data.error||'Could not open portal'); return;} window.location.href=data.url; }
  useEffect(()=>{ if(new URLSearchParams(window.location.search).get('success')) setMsg('Payment received. Stripe webhook may take a few seconds to update your plan.');},[])
  return <main className="container section"><h1>Billing</h1><div className="card"><p>{msg}</p><button className="btn" onClick={openPortal}>Open Stripe customer portal</button></div></main>
}
