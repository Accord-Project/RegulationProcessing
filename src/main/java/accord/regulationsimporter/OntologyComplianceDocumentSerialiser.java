/*
Copyright [2022] [Cardiff University]
*/


package accord.regulationsimporter;

import org.dcom.core.compliancedocument.*;
import org.dcom.core.compliancedocument.inline.*;
import org.dcom.core.compliancedocument.utils.GuidHelper;
import com.owlike.genson.Genson;
import com.owlike.genson.GensonBuilder;
import com.owlike.genson.stream.ObjectWriter;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.text.NumberFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
*A helper class that takes an in memory compliance document and produces a JSON string.
*/
public class OntologyComplianceDocumentSerialiser {

    private static ObjectWriter writer;
    private static final Logger LOGGER = LoggerFactory.getLogger( OntologyComplianceDocumentSerialiser.class );
    private static boolean STATIC_ID_MODE = true;
    private static int figureCount=1;
    private static int tableCount=1;

    private OntologyComplianceDocumentSerialiser() {
      
    }

    public static String serialise(ComplianceDocument document,String ontologyURI) {
        LOGGER.trace("Serialising "+document);
        Genson genson=new GensonBuilder().create();
        ByteArrayOutputStream outputStream=new ByteArrayOutputStream();
        writer=genson.createWriter(outputStream);
        writer.beginObject();
        writer.writeString("@base","https://data.accordproject.eu/");
        writer.writeName("@context").beginObject();
        writer.writeString("xsd","http://www.w3.org/2001/XMLSchema#");
        String[] aec3poDef = new String[] {"Document","DocumentSubdivision","ChecklistStatement","Table","imageData","Cell","Row","CheckStatement","Requirement","Application","Exception","Selection","asText","hasCaption","isOperationalizedBy","DeclarativeCheckMethod"};
        String[] aec3poDefType = new String[] {null,null,null,null,"xsd:string",null,null,null,null,null,null,null,"xsd:string","xsd:string",null,null};
        
        for (int i=0; i < aec3poDef.length;i++) {
          if (aec3poDefType[i] != null ) { 
            writer.writeName(aec3poDef[i]).beginObject();
            writer.writeString("@id","https://w3id.org/lbd/aec3po/"+aec3poDef[i]);
            writer.writeString("@type",aec3poDefType[i]);
            writer.endObject();
          } else writer.writeString(aec3poDef[i],"https://w3id.org/lbd/aec3po/"+aec3poDef[i]);
       
        }
        String[] dctDef = new String[] {"hasPart","title","modified","issued","relation","subject","sector","temporal","coverage","identifier"};
        String[] dctDefType = new String[] {null,"xsd:string","xsd:date","xsd:date","xsd:string","xsd:string","xsd:string","xsd:date","xsd:string","xsd:string"};
       
        for (int i=0; i < dctDef.length;i++) {
          if (dctDefType[i] != null ) { 
            writer.writeName(dctDef[i]).beginObject();
            writer.writeString("@id","http://purl.org/dc/terms/"+dctDef[i]);
            writer.writeString("@type",dctDefType[i]);
            writer.endObject();
          } else writer.writeString(dctDef[i],"http://purl.org/dc/terms/"+dctDef[i]);
       
        }

        //writer.writeString("type","");
        //writer.writeString("id","");
        writer.endObject();
        writer.writeString("@type","Document");
        serialiseMetadata(document);
        String id = document.getMetaDataString("dcterms:title");
        id=id.replace(" ","_");
        if (document.hasMetaData("dcom:startSectionNumber")) {
          STATIC_ID_MODE = false;
          id=id+"/"+document.getMetaDataString("dcom:startSectionNumber");
        }
        writer.writeString("@id",id);
        if (document.getNoSections() > 0) {
          writer.writeName("hasPart").beginArray();
          for (int i=0; i < document.getNoSections();i++) serialiseSection(document.getSection(i),id,i+1);
        }
        writer.endArray().endObject();
        writer.flush();
        return outputStream.toString();
    }

    private static void serialiseSection(Section s,String id,int identifier) {
        LOGGER.trace("Serialising "+s);
        writer.beginObject();
        writer.writeString("@type","DocumentSubdivision");
        if (STATIC_ID_MODE && s.hasMetaData("dcterms:identifier")) {
          String ident = id+"/"+s.getMetaDataString("dcterms:identifier").replace(".","/");
          String[] identSplit = ident.split("/");
          writer.writeString("@id",ident);
          writer.writeString("identifier",identSplit[identSplit.length-1]);
        }else {
          writer.writeString("@id",id+"/"+identifier);
          writer.writeNumber("identifier",identifier);
        }
        serialiseMetadata(s);
        if (s.getNoSubItems() > 0) {
          writer.writeName("hasPart").beginArray();
          for (int i=0; i < s.getNoSubItems();i++) {
            if (s.getSubItem(i) instanceof Section ) serialiseSection((Section)s.getSubItem(i),id+"/"+identifier,i+1);
            else if (s.getSubItem(i) instanceof Paragraph ) serialiseParagraph((Paragraph)s.getSubItem(i),id+"/"+identifier,i+1);
          }
          writer.endArray();
        }
        writer.endObject();
    }
  
    private static void serialiseParagraph(Paragraph p,String id,int identifier) {
        LOGGER.trace("Serialising "+p);
        writer.beginObject();
        if (p.getNoParagraphs()==0) writer.writeString("@type","Statement");
        else writer.writeString("@type","ChecklistStatement");
        serialiseMetadata(p);
          if (STATIC_ID_MODE && p.hasMetaData("dcterms:identifier")) {
          String ident = id+"/"+p.getMetaDataString("dcterms:identifier").replace(".","/");
          String[] identSplit = ident.split("/");
          writer.writeString("@id",ident);
          writer.writeString("identifier",identSplit[identSplit.length-1]);
        }else {
          writer.writeString("@id",id+"/"+identifier);
          writer.writeNumber("identifier",identifier);
        }
        serialiseInlineItems(p, p.getNoSubItems() == 0,id);

        if (p.getNoSubItems()> 0) {
          if (p.getNoInlineItems() < 2) writer.writeName("hasPart").beginArray();
          for (int i=0; i < p.getNoSubItems();i++) {
            if (p.getSubItem(i) instanceof Table || p.getSubItem(i) instanceof Figure) serialiseInsert((Insert)p.getSubItem(i),i+1,id);
            else if (p.getSubItem(i) instanceof Paragraph) {
              serialiseParagraph((Paragraph)p.getSubItem(i),id+"/"+identifier,i+1);
            }
          }
          writer.endArray();
        }
        writer.endObject();      
    }

    private static void serialiseInsert(Insert i,int identifier, String ident) {
        LOGGER.trace("Serialising "+i);
        writer.beginObject();
        writer.writeNumber("identifier",identifier);
        if (i instanceof Table) {
            writer.writeString("@type","Table");
            String actualIdent;
            if (STATIC_ID_MODE) actualIdent = ident+"/"+i.getMetaDataString("caption").split(":")[0].replace(" ","_").replace(".","_");
            else actualIdent = ident+"/"+"Table"+tableCount;
            writer.writeString("@id",actualIdent);
            tableCount++;
            serialiseMetadata(i);
            Table t=(Table)i;
            writer.writeName("hasPart").beginArray();
            int rows = 1;
            if (t.getHeader()!=null) rows+=serialiseTableGroup(t.getHeader(),rows,actualIdent);
            if (t.getBody()!=null) rows+=serialiseTableGroup(t.getBody(),rows,actualIdent);
            if (t.getFooter()!=null) rows+=serialiseTableGroup(t.getFooter(),rows,actualIdent);
            writer.endArray();
            
        } else if (i instanceof Figure) {
          writer.writeString("@type","Figure");
          String actualIdent;

          if (STATIC_ID_MODE) actualIdent = i.getMetaDataString("caption").split(":")[0];
          else actualIdent = "Table"+figureCount;
          writer.writeString("@id",actualIdent);
          figureCount++;
          serialiseMetadata(i);
          String imageData=((Figure)i).getImageDataString();
          if (imageData!=null) writer.writeString("imageData",imageData);
        }
        writer.endObject();
    }

    private static int serialiseTableGroup(TableGroup g, int rows,String id) {
        LOGGER.trace("Serialising "+g);
        for (int i=0; i < g.getNoRows();i++) {
          Row r=g.getRow(i);
          writer.beginObject();
          writer.writeString("@type","Row");
          writer.writeNumber("identifier",i+1);
          writer.writeString("@id",id+"/"+(i+1));
          serialiseMetadata(r);
          writer.writeName("hasPart").beginArray();
          for (int z=0; z< r.getNoCells();z++) {
            writer.beginObject();
            writer.writeString("@type","Cell");
            writer.writeNumber("identifier",z+1);
            writer.writeString("@id",id+"/"+(i+1)+"/"+(z+1));
            serialiseMetadata(r.getCell(z));
            serialiseInlineItems(r.getCell(z).getBody(),true,id+"/"+i+"/"+z);
            writer.endObject();
          }
          writer.endArray().endObject();

        }
        return rows+g.getNoRows();
    }

    private static void serialiseInlineItems(Paragraph p,boolean endArray, String id) {
       if (p.getNoInlineItems() == 1) {
              //special case if just one inline item
              List<String> types = serialiseInlineItem(p.getInlineItem(0),id,1,true);

            } else if (p.getNoInlineItems() > 1){
              writer.writeName("hasPart").beginArray();
              for (int k=0; k < p.getNoInlineItems();k++) {
                writer.beginObject();
                List<String> types = serialiseInlineItem(p.getInlineItem(k),id,k+1,false);
                 if (types.size() > 1) {
                    writer.writeName("@type").beginArray();
                    for (String t: types) writer.writeString(t);
                    writer.endArray();
                  } else if (types.size()==1) writer.writeString("@type",types.get(0));
                    writer.endObject(); 
                  }
              if (endArray) writer.endArray();
            }
    }

    private static List<String> serialiseInlineItem(InlineItem i, String id, int ident, boolean singular) {
      List<String> types = new ArrayList<String>();

      LOGGER.trace("Serialising "+i);
      if (i instanceof RASEBox) {
        RASEBox box = (RASEBox) i;
        types.add("CheckStatement");
        if (box.getType() == RASEBox.REQUIREMENT_SECTION) types.add("Requirement");
        else if (box.getType() == RASEBox.APPLICATION_SECTION) types.add("Application");
        else if (box.getType() == RASEBox.EXCEPTION_SECTION) types.add("Exception");
        else if (box.getType() == RASEBox.SELECTION_SECTION) types.add("Selection");
        if (!singular) { 
            writer.writeString("@id",id+"/"+ident);
            writer.writeNumber("identifier",ident);
        }
        writer.writeName("hasPart").beginArray();
        for (int x=0; x < box.getNoSubItems();x++) {
          writer.beginObject();
          List<String> innerTypes = serialiseInlineItem(box.getSubItem(x),id+"/"+ident,x+1,false);
          if (innerTypes.size() > 1) {
            writer.writeName("@type").beginArray();
            for (String t: innerTypes) writer.writeString(t);
            writer.endArray();
          } else if (innerTypes.size()==1) writer.writeString("@type",innerTypes.get(0));
          writer.endObject();
        }
        writer.endArray();
      }
      else if (i instanceof RASETag) {
        RASETag tag = (RASETag) i;
        types.add("CheckStatement");
        if (tag.getType() == RASETag.REQUIREMENT) types.add("Requirement");
        else if (tag.getType() == RASETag.APPLICATION) types.add("Application");
        else if (tag.getType() == RASETag.EXCEPTION) types.add("Exception");
        else if (tag.getType() == RASETag.SELECTION) types.add("Selection");
        writer.writeString("asText",tag.getBody());
        if (!singular) {
          writer.writeString("@id",id+"/"+ident);
          writer.writeNumber("identifier",ident);
        }
        writer.writeName("isOperationalizedBy");
        writer.beginObject();
        writer.writeString("@type","DeclarativeCheckMethod");
        writer.writeString("@id",id+"/"+ident+"/"+"method");
        String raseText=":"+tag.getSanitisedProperty().replace(" ","_")+" "+tag.getComparator()+" ";
        try {
            NumberFormat.getInstance().parse(tag.getValue()).getClass().getName();
            raseText+=tag.getValue();  
        } catch (Exception e) {
          if (tag.getValue().equalsIgnoreCase("true") || tag.getValue().equalsIgnoreCase("false")) raseText+=tag.getValue(); 
          else raseText+="\""+tag.getValue()+"\"";  
        }
        raseText+=" "+tag.getUnit();
     
        writer.writeString("asText",raseText);
        writer.endObject();

      } 
      else if (i instanceof InlineString) {
        InlineString str = (InlineString) i;
        if (!singular) {
          writer.writeString("@id",id+"/"+ident);
          writer.writeNumber("identifier",ident);
        }
        writer.writeString("asText",str.generateText());
        types.add("Statement");
      }
      return types;
    }

    private static String mapMetaData(String inName) {
      switch(inName) {
        case "dcterms:identifier":
          return null;
        case "raseId":
          return null;
        case "raseType":
          return null;
        case "numbered":
          return null;
        case "dcterms:title":
          return "title";
        case "dcterms:modified":
          return "modified";
        case "dcterms:dateCreated":
          return "issued";
        case "dcterms:language":
          return null;
        case "dcterms:relation":
          return "relation";
        case "caption":
          return "caption";
        case "dcterms:type":
          return null;
        case "dcterms:coverage.spatial":
          return "coverage";
        case "dcterms:coverage.temporal":
          return "temporal";
        case "dcterms:subject":
          return "subject";
        case "dcterms:sector":
          return "sector";
        default:
          System.out.println("Unknown:"+inName);
          return null;
      }

    } 

    private static void serialiseMetadata(ComplianceItem i) {
        boolean hasId=false;
        for(String mDName: i.getMetaDataList()) {
          String newName = mapMetaData(mDName);
          if (newName ==null) continue;
          if (i.isListMetadata(mDName)){
            writer.writeName(newName).beginArray();
            ArrayList<String> data=i.getMetaDataList(mDName);
            for (String d:data) writer.writeString(d);
            writer.endArray();
          }else {
            writer.writeString(newName,i.getMetaDataString(mDName));
          }
        }
    }

}
