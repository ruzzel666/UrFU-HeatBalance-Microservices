import React from 'react';
import { Popover, Typography, Tag, Divider, Space } from 'antd';
import { InfoCircleOutlined, BookOutlined } from '@ant-design/icons';
import { getProvenance } from '../../utils/provenanceCatalog';

const { Text, Paragraph } = Typography;

/**
 * ProvenanceTooltip:
 * Ant Design Popover rendering theoretical formula, thermodynamic methodology,
 * and documentation citation from docs/models/ for heat balance articles and KPIs.
 */
export default function ProvenanceTooltip({
  itemKey,
  itemName,
  furnaceType,
  children,
  placement = 'top',
  showIcon = true,
}) {
  const meta = getProvenance(itemKey || itemName, furnaceType);

  if (!meta) {
    return children || <span>{itemName || itemKey}</span>;
  }

  const content = (
    <div style={{ maxWidth: 380, padding: '4px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text strong style={{ fontSize: 14 }}>
          {meta.name}
        </Text>
        <Tag color="volcano" style={{ fontWeight: 600 }}>
          {meta.symbol}
        </Tag>
      </div>

      <Divider style={{ margin: '8px 0' }} />

      <div
        style={{
          background: '#f8f9fa',
          border: '1px solid #e9ecef',
          padding: '8px 12px',
          borderRadius: 6,
          marginBottom: 8,
        }}
      >
        <Text
          code
          style={{
            fontSize: 12,
            display: 'block',
            wordBreak: 'break-word',
            color: '#1a365d',
            fontFamily: 'Consolas, Monaco, "Courier New", monospace',
          }}
        >
          {meta.formula}
        </Text>
      </div>

      <Paragraph
        type="secondary"
        style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}
      >
        {meta.methodology}
      </Paragraph>

      <div style={{ fontSize: 11, color: '#6c757d', background: '#fafafa', padding: 8, borderRadius: 4 }}>
        <Space orientation="vertical" size={2} style={{ width: '100%' }}>
          <div>
            <BookOutlined style={{ marginRight: 4, color: '#1890ff' }} />
            <Text strong style={{ fontSize: 11 }}>
              {meta.sourceDoc}
            </Text>
          </div>
          <div>{meta.sourceSection}</div>
          <div style={{ color: '#495057' }}>{meta.citation}</div>
          {meta.benchmark && (
            <div style={{ marginTop: 4 }}>
              <Tag color="blue" style={{ fontSize: 10 }}>
                {meta.benchmark}
              </Tag>
            </div>
          )}
        </Space>
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      title={null}
      placement={placement}
      trigger={['hover', 'focus']}
      overlayStyle={{ maxWidth: 400 }}
    >
      <span
        style={{
          cursor: 'help',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          borderBottom: '1px dotted #1890ff',
        }}
      >
        {children || itemName || itemKey}
        {showIcon && (
          <InfoCircleOutlined
            style={{ color: '#1890ff', fontSize: 12, opacity: 0.8 }}
            aria-label="Справка по формуле и методике"
          />
        )}
      </span>
    </Popover>
  );
}
