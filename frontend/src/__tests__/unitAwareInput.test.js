/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Form } from 'antd';
import UnitAwareInput from '../components/UnitAwareInput/UnitAwareInput';
import { UnitsProvider } from '../context/UnitsContext';

const h = React.createElement;

beforeEach(() => {
  // Mock window.matchMedia for Ant Design components in jsdom environment
  if (typeof window !== 'undefined') {
    window.matchMedia =
      window.matchMedia ||
      function () {
        return {
          matches: false,
          addListener: function () {},
          removeListener: function () {},
          addEventListener: function () {},
          removeEventListener: function () {},
          dispatchEvent: function () {
            return true;
          },
        };
      };
  }
});

describe('UnitAwareInput component', () => {
  it('renders correctly with canonical value in default SI unit', () => {
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'massFlow',
          value: 2500,
          id: 'test-mass-flow',
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    expect(input.value).toBe('2500');
  });

  it('renders converted value when a specific unit is provided', () => {
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'massFlow',
          unit: 'ton_per_h',
          value: 3000,
          id: 'test-mass-ton',
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    // 3000 kg/h = 3 t/h
    expect(Number(input.value)).toBe(3);
  });

  it('converts user input back to canonical value on change', () => {
    const handleChange = vi.fn();
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'massFlow',
          unit: 'ton_per_h',
          value: 1000,
          onChange: handleChange,
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '4.5' } });

    // 4.5 t/h -> 4500 kg/h canonical
    expect(handleChange).toHaveBeenCalledWith(4500);
  });

  it('handles temperature conversion between Celsius and Fahrenheit', () => {
    const handleChange = vi.fn();
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'temperature',
          unit: 'fahrenheit',
          value: 100, // 100 °C
          onChange: handleChange,
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    // 100 °C = 212 °F
    expect(Number(input.value)).toBe(212);

    // Enter 32 °F -> canonical should be 0 °C
    fireEvent.change(input, { target: { value: '32' } });
    expect(handleChange).toHaveBeenCalledWith(0);
  });

  it('supports the extended dimensions (mass, length, area, time)', () => {
    const handleChange = vi.fn();
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'mass',
          unit: 'ton',
          value: 5000, // 5000 kg = 5 ton
          onChange: handleChange,
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    expect(Number(input.value)).toBe(5);

    fireEvent.change(input, { target: { value: '2.5' } });
    expect(handleChange).toHaveBeenCalledWith(2500);
  });

  it('binds seamlessly to Ant Design Form.Item', () => {
    const FormWrapper = () => {
      const [form] = Form.useForm();
      return h(
        Form,
        { form, initialValues: { testField: 1000 } },
        h(
          Form.Item,
          { name: 'testField', label: 'Расход' },
          h(UnitAwareInput, { dimension: 'massFlow', unit: 'kg_per_h' })
        )
      );
    };

    render(h(UnitsProvider, null, h(FormWrapper)));

    const input = screen.getByRole('spinbutton');
    expect(input.value).toBe('1000');
  });

  it('gracefully handles null and undefined inputs without NaN', () => {
    const handleChange = vi.fn();
    render(
      h(
        UnitsProvider,
        null,
        h(UnitAwareInput, {
          dimension: 'massFlow',
          value: 1000,
          onChange: handleChange,
        })
      )
    );

    const input = screen.getByRole('spinbutton');
    expect(input.value).toBe('1000');

    fireEvent.change(input, { target: { value: '' } });
    expect(handleChange).toHaveBeenCalledWith(null);
  });
});
