import React from 'react';
import {ExternalLink} from 'lucide-react';
import {usePluginData} from '@docusaurus/useGlobalData';
import styles from './pdf.module.css';

export default function PdfOpenLink({source}) {
  const assets = usePluginData('pdf-previews');
  const url = assets?.[source.url] ?? source.url;
  return (
    <a className={styles.openLink} href={url} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={16} /> Open PDF in new tab
    </a>
  );
}
