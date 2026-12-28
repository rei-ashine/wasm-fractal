import React from 'react';
import { usePageTitle } from '../hooks/usePageTitle';

const Privacy: React.FC = () => {
  usePageTitle('Privacy Policy');
  return (
    <div style={{ textAlign: 'left' }}>
      <h1 className="display-4 mb-3" style={{ textAlign: 'center' }}>Privacy Policy</h1>
      <br />

      <p>
        Our website uses Google Tag Manager to help us manage and analyze the usage of our website.
        Google Tag Manager is a tool that allows us to add and manage various website tags, including Google Analytics, through a single interface.
      </p>

      <p>
        Using our website, you consent to the use of Google Tag Manager and the collection and use of data by Google through their privacy policy,
        which can be found at <a href="https://policies.google.com/privacy" style={{ color: '#212529' }}>https://policies.google.com/privacy</a>.
      </p>

      <p>
        We use Google Analytics 4 (GA4) to understand how our website is used and to help us improve the user experience.
        GA4 may use cookies and other tracking technologies to collect information about website usage,
        including the number of visitors, the websites that referred them, and the pages they visited.
        We do not use Google Analytics to track or collect personally identifiable information (PII).
      </p>

      <p>
        You can opt out of Google Analytics tracking by installing the Google Analytics Opt-out Browser Add-on,
        available at <a href="https://tools.google.com/dlpage/gaoptout" style={{ color: '#212529' }}>https://tools.google.com/dlpage/gaoptout</a>.
      </p>

      <p>
        We may also use other tags through Google Tag Manager, such as tags for conversion tracking and remarketing.
        These tags may collect information about website usage, including pages visited, and actions taken on the website.
      </p>

      <p>
        The data collected through Google Tag Manager and Google Analytics is sent to Google, which handles it under its privacy policy above.
        We do not share it with anyone else.
      </p>

      <p>
        To show the pages, your browser also loads files from other services: the web font from Google Fonts,
        and Bootstrap and MathJax from jsDelivr. The website itself is hosted on GitHub Pages.
        To send you the files, these services receive your IP address and information your browser sends, such as its type.
        jsDelivr also uses IP addresses for statistics; its privacy policy can be found
        at <a href="https://www.jsdelivr.com/terms/privacy-policy" style={{ color: '#212529' }}>https://www.jsdelivr.com/terms/privacy-policy</a>.
        We do not receive this data.
      </p>

      <p>
        This privacy policy was last updated on December 28, 2026.
      </p>
      <br />
    </div>
  );
};

export default Privacy;
