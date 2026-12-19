import type { Metadata } from "next";

import { JsonLd } from "#/components/json-ld";
import { DATASET, DATASET_COMPILED, SOURCE_COUNT } from "#/data";
import { datasetStructuredData, seo } from "#/lib/site";

import { DataPage } from "./data-page";

export const metadata: Metadata = seo("data");

const Data = () => (
	<>
		<JsonLd
			data={datasetStructuredData({
				compiled: DATASET_COMPILED,
				documents: SOURCE_COUNT,
				records: DATASET.length,
			})}
		/>
		<DataPage />
	</>
);

export default Data;
