import { db } from '@/api/base44Client';

import React, { useState } from 'react';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, CheckCircle2, Loader2, FileText, AlertCircle } from 'lucide-react';

/**
 * BulkImportDialog
 * Props:
 *   open: boolean
 *   onOpenChange: fn
 *   title: string
 *   description: string
 *   extractionSchema: object  – JSON schema for the array items to extract
 *   onImport: async fn(records[]) – called with extracted records to save
 *   previewColumns: [{key, label}]  – columns to show in preview table
 */
export default function BulkImportDialog({ open, onOpenChange, title, description, extractionSchema, onImport, previewColumns }) {
  const [file, setFile] = useState(null);
  const [stage, setStage] = useState('idle'); // idle | extracting | preview | importing | done | error
  const [records, setRecords] = useState([]);
  const [selected, setSelected] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [importedCount, setImportedCount] = useState(0);

  const reset = () => {
    setFile(null);
    setStage('idle');
    setRecords([]);
    setSelected([]);
    setErrorMsg('');
    setImportedCount(0);
  };

  const handleClose = (v) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const handleExtract = async () => {
    if (!file) return;
    setStage('extracting');
    setErrorMsg('');

    // Upload file first
    const { file_url } = await db.integrations.Core.UploadFile({ file });

    // Use LLM to extract structured data
    const result = await db.integrations.Core.InvokeLLM({
      prompt: `Extract all records from the uploaded document. Return a JSON array of objects matching the schema provided. Be thorough and extract every record you can find. If a field is missing, leave it as an empty string. Document schema context: ${description}`,
      file_urls: [file_url],
      response_json_schema: {
        type: 'object',
        properties: {
          records: {
            type: 'array',
            items: extractionSchema,
          },
        },
      },
    });

    const extracted = result?.records || [];
    if (extracted.length === 0) {
      setErrorMsg('No records could be extracted from this file. Please check the file has the expected information.');
      setStage('error');
      return;
    }

    setRecords(extracted);
    setSelected(extracted.map((_, i) => i));
    setStage('preview');
  };

  const toggleRow = (i) => {
    setSelected(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  };

  const toggleAll = () => {
    setSelected(selected.length === records.length ? [] : records.map((_, i) => i));
  };

  const handleImport = async () => {
    setStage('importing');
    const toImport = records.filter((_, i) => selected.includes(i));
    await onImport(toImport);
    setImportedCount(toImport.length);
    setStage('done');
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[#1e3a5f] flex items-center gap-2">
            <FileText className="w-5 h-5" /> {title}
          </DialogTitle>
        </DialogHeader>

        {/* IDLE: file upload */}
        {stage === 'idle' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">{description}</p>
            <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-[#1e3a5f] hover:bg-slate-50 transition-colors">
              <Upload className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-sm font-medium text-slate-600">{file ? file.name : 'Click to upload PDF or DOCX'}</span>
              <span className="text-xs text-slate-400 mt-1">Supported: .pdf, .docx, .doc</span>
              <input type="file" className="hidden" accept=".pdf,.docx,.doc" onChange={handleFileChange} />
            </label>
            {file && (
              <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
                <FileText className="w-4 h-4" /> {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </div>
            )}
            <Button onClick={handleExtract} disabled={!file} className="w-full bg-[#1e3a5f] hover:bg-[#2a4f7a]">
              Extract Records with AI
            </Button>
          </div>
        )}

        {/* EXTRACTING */}
        {stage === 'extracting' && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <Loader2 className="w-10 h-10 text-[#1e3a5f] animate-spin" />
            <p className="text-slate-600 font-medium">AI is reading your document...</p>
            <p className="text-xs text-slate-400">This may take 10–20 seconds</p>
          </div>
        )}

        {/* ERROR */}
        {stage === 'error' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-red-50 rounded-lg text-red-700">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="text-sm">{errorMsg}</p>
            </div>
            <Button variant="outline" onClick={reset} className="w-full">Try Again</Button>
          </div>
        )}

        {/* PREVIEW */}
        {stage === 'preview' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">
                <span className="font-semibold text-[#1e3a5f]">{records.length}</span> records extracted.
                Select which to import.
              </p>
              <Button variant="outline" size="sm" onClick={toggleAll}>
                {selected.length === records.length ? 'Deselect All' : 'Select All'}
              </Button>
            </div>
            <div className="overflow-auto max-h-72 border rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="p-2 text-left w-8">
                      <input type="checkbox" checked={selected.length === records.length} onChange={toggleAll} />
                    </th>
                    {previewColumns.map(col => (
                      <th key={col.key} className="p-2 text-left font-semibold text-slate-600">{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((rec, i) => (
                    <tr key={i} className={`border-t ${selected.includes(i) ? 'bg-white' : 'bg-slate-50 opacity-50'}`}>
                      <td className="p-2">
                        <input type="checkbox" checked={selected.includes(i)} onChange={() => toggleRow(i)} />
                      </td>
                      {previewColumns.map(col => (
                        <td key={col.key} className="p-2 text-slate-700">{rec[col.key] || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={reset} className="flex-1">Start Over</Button>
              <Button
                onClick={handleImport}
                disabled={selected.length === 0}
                className="flex-1 bg-[#1e3a5f] hover:bg-[#2a4f7a]"
              >
                Import {selected.length} Record{selected.length !== 1 ? 's' : ''}
              </Button>
            </div>
          </div>
        )}

        {/* IMPORTING */}
        {stage === 'importing' && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <Loader2 className="w-10 h-10 text-[#1e3a5f] animate-spin" />
            <p className="text-slate-600 font-medium">Importing records...</p>
          </div>
        )}

        {/* DONE */}
        {stage === 'done' && (
          <div className="flex flex-col items-center justify-center py-12 gap-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500" />
            <p className="text-lg font-semibold text-slate-700">Import Complete!</p>
            <p className="text-sm text-slate-500">{importedCount} record{importedCount !== 1 ? 's' : ''} successfully imported.</p>
            <Button onClick={() => handleClose(false)} className="bg-[#1e3a5f] hover:bg-[#2a4f7a]">Done</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}