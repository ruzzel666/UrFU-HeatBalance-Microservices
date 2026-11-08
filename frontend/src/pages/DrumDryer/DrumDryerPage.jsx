import GenericCalculatorPage from '../../components/CalculatorEngine/GenericCalculatorPage';
import { drumDryerSchema } from '../../schemas/drumDryerSchema';
import DrumDryerResultsView from './DrumDryerResultsView';
import './DrumDryerPage.css';

export const defaultValues = drumDryerSchema.defaultValues;

export default function DrumDryerPage() {
  return (
    <GenericCalculatorPage
      schema={drumDryerSchema}
      ResultsComponent={DrumDryerResultsView}
    />
  );
}
