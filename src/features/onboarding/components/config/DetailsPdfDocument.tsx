// PDF for View Details (a generated document, not browser print). Loaded lazily from DetailsDrawer.
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { DetailsModel } from '../../domain/details';

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: 'Helvetica', color: '#1f2937' },
  h1: { fontSize: 18, fontWeight: 700, marginBottom: 2 },
  sub: { color: '#6b7280', marginBottom: 14 },
  h2: { fontSize: 12, fontWeight: 700, marginTop: 14, marginBottom: 6, color: '#4e44c2' },
  row: { flexDirection: 'row', marginBottom: 3 },
  label: { width: 140, color: '#6b7280' },
  value: { flex: 1 },
  cell: { flex: 1, paddingRight: 6 },
  head: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#d1d5db', paddingBottom: 3, marginBottom: 3, fontWeight: 700 },
});

export function DetailsPdfDocument({ model }: { model: DetailsModel }) {
  return (
    <Document>
      <Page size="LETTER" style={s.page}>
        <Text style={s.h1}>Onboarding Configuration Details</Text>
        <Text style={s.sub}>{model.summary[0][1]} · generated {new Date().toLocaleDateString('en-US')}</Text>
        <Text style={s.h2}>Configuration</Text>
        {model.summary.map(([k, v]) => (
          <View key={k} style={s.row}><Text style={s.label}>{k}</Text><Text style={s.value}>{v}</Text></View>
        ))}
        {model.cancellation && (
          <View style={s.row}><Text style={s.label}>Cancellation</Text><Text style={s.value}>{model.cancellation.at} by {model.cancellation.by}: {model.cancellation.reason}</Text></View>
        )}
        <Text style={s.h2}>Selected modules</Text>
        <Text>{model.modules.length ? model.modules.join(', ') : 'No modules associated.'}</Text>
        {model.warnings.length > 0 && (<><Text style={s.h2}>License warnings</Text>{model.warnings.map((w) => <Text key={w}>- {w}</Text>)}</>)}
        <Text style={s.h2}>Progress</Text>
        <View style={s.row}><Text style={s.label}>Checklist answers approved</Text><Text style={s.value}>{model.progress.checklist.approved} of {model.progress.checklist.total} ({model.progress.checklist.pending} waiting for review, {model.progress.checklist.returned} returned)</Text></View>
        <View style={s.row}><Text style={s.label}>Settings applied</Text><Text style={s.value}>{model.progress.settings.completed} of {model.progress.settings.total} ({model.progress.settings.failed} failed)</Text></View>
        <View style={s.row}><Text style={s.label}>Manual tasks done</Text><Text style={s.value}>{model.progress.manual.completed} of {model.progress.manual.total}</Text></View>
        <View style={s.row}><Text style={s.label}>Imports configured / verified</Text><Text style={s.value}>{model.progress.imports.configured} / {model.progress.imports.verified} of {model.progress.imports.required}</Text></View>
        <Text style={s.h2}>Phases</Text>
        {model.phases.map(([k, v]) => (
          <View key={k} style={s.row}><Text style={s.label}>{k}</Text><Text style={s.value}>{v}</Text></View>
        ))}
        {model.appliedSettings.length > 0 && (
          <>
            <Text style={s.h2}>Settings (simulated)</Text>
            <View style={s.head}><Text style={s.cell}>System</Text><Text style={s.cell}>Setting</Text><Text style={s.cell}>Scope</Text><Text style={s.cell}>Value</Text><Text style={s.cell}>Status</Text></View>
            {model.appliedSettings.map((o, i) => (
              <View key={i} style={s.row} wrap={false}><Text style={s.cell}>{o.system}</Text><Text style={s.cell}>{o.target}</Text><Text style={s.cell}>{o.site}</Text><Text style={s.cell}>{o.value}</Text><Text style={s.cell}>{o.status}</Text></View>
            ))}
          </>
        )}
        {model.manualTasks.length > 0 && (<><Text style={s.h2}>Manual tasks</Text>{model.manualTasks.map((t, i) => <Text key={i}>- {t.title}: {t.status}</Text>)}</>)}
      </Page>
    </Document>
  );
}
