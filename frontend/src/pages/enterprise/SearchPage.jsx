import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, FileText, Users, ScrollText, Share2 } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, classificationTone, statusTone } from '../../components/ui/Badge';
import { Select } from '../../components/ui/FormControls';

export function SearchPage() {
  const { addToast } = useToast();
  const [query, setQuery] = useState('');
  const [classification, setClassification] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim() && !classification) return;
    setSearching(true);
    try {
      const { data } = await api.get('/search', {
        params: { q: query, classification },
      });
      setResults(data);
    } catch (err) {
      addToast(err.response?.data?.error || 'Search failed', 'error');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Global Zero-Trust Search</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Search strictly across documents, users, audit events, and shares you are authorized to access
        </p>
      </div>

      <Card>
        <CardContent>
          <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search document titles, user emails, event IDs, actions..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30"
              />
            </div>
            <Select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              className="w-48"
            >
              <option value="">All Classifications</option>
              <option value="Public">Public</option>
              <option value="Internal">Internal</option>
              <option value="Confidential">Confidential</option>
              <option value="Highly Confidential">Highly Confidential</option>
            </Select>
            <Button type="submit" loading={searching}>
              Search Vault
            </Button>
          </form>
        </CardContent>
      </Card>

      {results && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader
              title={`Authorized Documents (${results.documents?.length || 0})`}
              action={
                <Link to="/documents">
                  <Button size="sm" variant="outline">Open Documents</Button>
                </Link>
              }
            />
            <div className="divide-y divide-surface-border">
              {(results.documents || []).length === 0 ? (
                <div className="p-5 text-xs text-slate-500">No authorized documents matched.</div>
              ) : (
                results.documents.map((d) => (
                  <div key={d._id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-navy-900" />
                      <div>
                        <div className="font-semibold text-navy-900">{d.title}</div>
                        <div className="text-xs text-slate-500">{d.originalName}</div>
                      </div>
                    </div>
                    <Badge tone={classificationTone(d.classification)}>{d.classification}</Badge>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={`Authorized Audit Events (${results.auditLogs?.length || 0})`} />
            <div className="divide-y divide-surface-border">
              {(results.auditLogs || []).length === 0 ? (
                <div className="p-5 text-xs text-slate-500">No authorized audit events matched.</div>
              ) : (
                results.auditLogs.map((a) => (
                  <div key={a.eventId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <ScrollText className="w-4 h-4 text-shield-teal" />
                      <div>
                        <div className="font-mono font-semibold text-navy-900">{a.action}</div>
                        <div className="text-slate-500">{a.actorEmail}</div>
                      </div>
                    </div>
                    <Badge tone={statusTone(a.outcome)}>{a.outcome}</Badge>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={`Authorized Users (${results.users?.length || 0})`} />
            <div className="divide-y divide-surface-border">
              {(results.users || []).length === 0 ? (
                <div className="p-5 text-xs text-slate-500">No user records returned for your role/query.</div>
              ) : (
                results.users.map((u) => (
                  <div key={u._id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-navy-900" />
                      <div>
                        <div className="font-semibold text-navy-900">{u.name}</div>
                        <div className="text-xs font-mono text-slate-500">{u.email}</div>
                      </div>
                    </div>
                    <Badge tone="navy">{u.role}</Badge>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={`Sharing Records (${results.shares?.length || 0})`} />
            <div className="divide-y divide-surface-border">
              {(results.shares || []).length === 0 ? (
                <div className="p-5 text-xs text-slate-500">No sharing records matched.</div>
              ) : (
                results.shares.map((s) => (
                  <div key={s._id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Share2 className="w-4 h-4 text-shield-teal" />
                      <div>
                        <div className="font-semibold text-navy-900">{s.documentId?.title}</div>
                        <div className="text-slate-500">
                          {s.sharedBy?.email} → {s.recipientId?.email}
                        </div>
                      </div>
                    </div>
                    <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
