// Where the preview of each font in the library comes from: same-origin URLs only.
// Included fonts are static resources (catalogue: DxIncludedFonts.cls); uploaded fonts are Files.
import LatoRegular from '@salesforce/resourceUrl/DxFont_Lato_Regular';
import LatoBold from '@salesforce/resourceUrl/DxFont_Lato_Bold';
import LatoItalic from '@salesforce/resourceUrl/DxFont_Lato_Italic';
import LatoBoldItalic from '@salesforce/resourceUrl/DxFont_Lato_BoldItalic';
import MerriweatherRegular from '@salesforce/resourceUrl/DxFont_Merriweather_Regular';
import MerriweatherBold from '@salesforce/resourceUrl/DxFont_Merriweather_Bold';
import MerriweatherItalic from '@salesforce/resourceUrl/DxFont_Merriweather_Italic';
import MerriweatherBoldItalic from '@salesforce/resourceUrl/DxFont_Merriweather_BoldItalic';
import MontserratRegular from '@salesforce/resourceUrl/DxFont_Montserrat_Regular';
import MontserratBold from '@salesforce/resourceUrl/DxFont_Montserrat_Bold';
import MontserratItalic from '@salesforce/resourceUrl/DxFont_Montserrat_Italic';
import MontserratBoldItalic from '@salesforce/resourceUrl/DxFont_Montserrat_BoldItalic';
import OpenSansRegular from '@salesforce/resourceUrl/DxFont_OpenSans_Regular';
import OpenSansBold from '@salesforce/resourceUrl/DxFont_OpenSans_Bold';
import OpenSansItalic from '@salesforce/resourceUrl/DxFont_OpenSans_Italic';
import OpenSansBoldItalic from '@salesforce/resourceUrl/DxFont_OpenSans_BoldItalic';
import PlayfairDisplayRegular from '@salesforce/resourceUrl/DxFont_PlayfairDisplay_Regular';
import PlayfairDisplayBold from '@salesforce/resourceUrl/DxFont_PlayfairDisplay_Bold';
import PlayfairDisplayItalic from '@salesforce/resourceUrl/DxFont_PlayfairDisplay_Italic';
import PlayfairDisplayBoldItalic from '@salesforce/resourceUrl/DxFont_PlayfairDisplay_BoldItalic';
import RobotoRegular from '@salesforce/resourceUrl/DxFont_Roboto_Regular';
import RobotoBold from '@salesforce/resourceUrl/DxFont_Roboto_Bold';
import RobotoItalic from '@salesforce/resourceUrl/DxFont_Roboto_Italic';
import RobotoBoldItalic from '@salesforce/resourceUrl/DxFont_Roboto_BoldItalic';
import RobotoMonoRegular from '@salesforce/resourceUrl/DxFont_RobotoMono_Regular';
import RobotoMonoBold from '@salesforce/resourceUrl/DxFont_RobotoMono_Bold';
import RobotoMonoItalic from '@salesforce/resourceUrl/DxFont_RobotoMono_Italic';
import RobotoMonoBoldItalic from '@salesforce/resourceUrl/DxFont_RobotoMono_BoldItalic';
import SourceSerifRegular from '@salesforce/resourceUrl/DxFont_SourceSerif_Regular';
import SourceSerifBold from '@salesforce/resourceUrl/DxFont_SourceSerif_Bold';
import SourceSerifItalic from '@salesforce/resourceUrl/DxFont_SourceSerif_Italic';
import SourceSerifBoldItalic from '@salesforce/resourceUrl/DxFont_SourceSerif_BoldItalic';

const FILE_PATH = '/sfc/servlet.shepherd/version/download/';

const INCLUDED = {
    Lato: { Regular: LatoRegular, Bold: LatoBold, Italic: LatoItalic, 'Bold Italic': LatoBoldItalic },
    Merriweather: { Regular: MerriweatherRegular, Bold: MerriweatherBold, Italic: MerriweatherItalic, 'Bold Italic': MerriweatherBoldItalic },
    Montserrat: { Regular: MontserratRegular, Bold: MontserratBold, Italic: MontserratItalic, 'Bold Italic': MontserratBoldItalic },
    'Open Sans': { Regular: OpenSansRegular, Bold: OpenSansBold, Italic: OpenSansItalic, 'Bold Italic': OpenSansBoldItalic },
    'Playfair Display': { Regular: PlayfairDisplayRegular, Bold: PlayfairDisplayBold, Italic: PlayfairDisplayItalic, 'Bold Italic': PlayfairDisplayBoldItalic },
    Roboto: { Regular: RobotoRegular, Bold: RobotoBold, Italic: RobotoItalic, 'Bold Italic': RobotoBoldItalic },
    'Roboto Mono': { Regular: RobotoMonoRegular, Bold: RobotoMonoBold, Italic: RobotoMonoItalic, 'Bold Italic': RobotoMonoBoldItalic },
    'Source Serif 4': { Regular: SourceSerifRegular, Bold: SourceSerifBold, Italic: SourceSerifItalic, 'Bold Italic': SourceSerifBoldItalic }
};

/** The faces of a library family that can be previewed, as [{ face, url }]. */
export function previewFacesOf(family) {
    const included = family.source === 'Included' ? INCLUDED[family.familyName] || {} : undefined;
    return (family.faces || []).map(({ face, contentVersionId }) => {
        if (included) {
            return { face, url: included[face] };
        }
        return { face, url: contentVersionId ? FILE_PATH + encodeURIComponent(contentVersionId) : undefined };
    });
}
