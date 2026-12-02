// Generates and downloads the View Details PDF. Loaded lazily from DetailsDrawer so @react-pdf stays out of the main bundle.
import { pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import type { DetailsModel } from '../../domain/details';
import { DetailsPdfDocument } from './DetailsPdfDocument';

export async function exportDetailsPdf(model: DetailsModel, fileName: string): Promise<void> {
  const blob = await pdf(<DetailsPdfDocument model={model} />).toBlob();
  saveAs(blob, fileName);
}
