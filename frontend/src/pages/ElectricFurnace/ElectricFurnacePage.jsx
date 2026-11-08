import GenericCalculatorPage from '../../components/CalculatorEngine/GenericCalculatorPage';
import { electricFurnaceSchema } from '../../schemas/electricFurnaceSchema';
import ElectricResultsView from './ElectricResultsView';
import './ElectricFurnacePage.css';

export const defaultValues = electricFurnaceSchema.defaultValues;

export default function ElectricFurnacePage() {
  return (
    <GenericCalculatorPage
      schema={electricFurnaceSchema}
      ResultsComponent={ElectricResultsView}
    />
  );
}
