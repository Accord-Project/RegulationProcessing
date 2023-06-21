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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
*A helper class that takes an in memory compliance document and produces a JSON string.
*/
public class OntologyComplianceDocumentSerialiser {

    private static ObjectWriter writer;
    private static final Logger LOGGER = LoggerFactory.getLogger( OntologyComplianceDocumentSerialiser.class );

    private OntologyComplianceDocumentSerialiser() {
      
    }

    public static String serialise(ComplianceDocument document,String ontologyURI) {
        LOGGER.trace("Serialising "+document);
        Genson genson=new GensonBuilder().create();
        ByteArrayOutputStream outputStream=new ByteArrayOutputStream();
        writer=genson.createWriter(outputStream);
        writer.beginObject();
        writer.writeName("@context").beginObject();
        writer.writeString("aec3po","https://w3id.org/lbd/aec3po/");
        writer.writeString("dct","http://purl.org/dc/terms/");
        writer.endObject();
        writer.writeString("@type","aec3po:Document");
        serialiseMetadata(document);
        if (document.getNoSections() > 0) {
          writer.writeName("dct:hasFirstPart");
          for (int i=0; i < document.getNoSections();i++) {
              writer.beginObject();
              serialiseSection(document.getSection(i));
              if (i!=document.getNoSections()-1) writer.writeName("dct:hasNextSubdivision");
          }
          for (int i=0; i < document.getNoSections();i++) writer.endObject();
        }
        writer.endObject();
        writer.flush();
        return outputStream.toString();
    }

    private static void serialiseSection(Section s) {
        LOGGER.trace("Serialising "+s);
        writer.writeString("@type","aec3po:DocumentSubdivision");
        serialiseMetadata(s);
        if (s.getNoSubItems() > 0) {
          writer.writeName("dct:hasFirstPart");
          for (int i=0; i < s.getNoSubItems();i++) {
            writer.beginObject();
            if (s.getSubItem(i) instanceof Section ) serialiseSection((Section)s.getSubItem(i));
            else if (s.getSubItem(i) instanceof Paragraph ) serialiseParagraph((Paragraph)s.getSubItem(i));
            if (i!=s.getNoSubItems()-1) writer.writeName("dct:hasNextSubdivision");

          }
          for (int i=0; i < s.getNoSubItems();i++) writer.endObject();
        }
    }
  
    private static void serialiseParagraph(Paragraph p) {
        LOGGER.trace("Serialising "+p);
        if (p.getNoParagraphs()==0) writer.writeString("@type","aec3po:Statement");
        else writer.writeString("@type","aec3po:ChecklistStatement");
        serialiseMetadata(p);     
        
        int countOpen = 0;
        if (p.getNoInlineItems() == 1) {
          //special case if just one inline item
          serialiseInlineItem(p.getInlineItem(0),false);
        } else if (p.getNoInlineItems() > 1){
          writer.writeName("dct:hasFirstPart");
          for (int i=0; i < p.getNoInlineItems();i++) {
            writer.beginObject();
            countOpen++;
            serialiseInlineItem(p.getInlineItem(i),true);
            if (i!=p.getNoInlineItems()-1) writer.writeName("dct:hasNextSubdivision");

          }
        }

        if (p.getNoSubItems()> 0) {
          if (countOpen > 0) writer.writeName("dct:hasNextSubdivision");
          else writer.writeName("dct:hasFirstPart");

          for (int i=0; i < p.getNoSubItems();i++) {
            writer.beginObject();
            countOpen++;
            if (p.getSubItem(i) instanceof Table || p.getSubItem(i) instanceof Figure) serialiseInsert((Insert)p.getSubItem(i));
            else if (p.getSubItem(i) instanceof Paragraph) serialiseParagraph((Paragraph)p.getSubItem(i));
            if (i!=p.getNoSubItems()-1) writer.writeName("dct:hasNextSubdivision");
          }
        }
        for (int i=0; i < countOpen;i++) writer.endObject();      
    }

    private static void serialiseInsert(Insert i) {
        LOGGER.trace("Serialising "+i);
        if (i instanceof Table) {
            writer.writeString("@type","aec3po:Table");
            serialiseMetadata(i);
            Table t=(Table)i;
            writer.writeName("dct:hasFirstPart");
            int countOpen = 0;
            if (t.getHeader()!=null) {
              writer.beginObject();
              serialiseTableGroup("TableHeader",t.getHeader());
              countOpen++;
            }
            if (t.getBody()!=null) {
              if (countOpen > 0) writer.writeName("dct:hasNextSubdivision");
              writer.beginObject();
              countOpen++;
              serialiseTableGroup("TableBody",t.getBody());
            }
            if (t.getFooter()!=null) {
              if (countOpen > 0) writer.writeName("dct:hasNextSubdivision").beginObject();
              writer.beginObject();
              countOpen++;
              serialiseTableGroup("TableFooter",t.getFooter());
            }
            for (int x=0; x < countOpen;x++) writer.endObject();
            
        } else if (i instanceof Figure) {
          writer.writeString("@type","Figure");
          serialiseMetadata(i);
          String imageData=((Figure)i).getImageDataString();
          if (imageData!=null) writer.writeString("aec3po:imageData",imageData);
        }
    }

    private static void serialiseTableGroup(String name,TableGroup g) {
        LOGGER.trace("Serialising "+g);
        serialiseMetadata(g);
        writer.writeString("@type","aec3po:"+name);
        writer.writeName("dct:hasFirstPart");
        for (int i=0; i < g.getNoRows();i++) {
          Row r=g.getRow(i);
          writer.beginObject();
          serialiseMetadata(r);
          writer.writeName("dct:hasFirstPart");
          for (int z=0; z< r.getNoCells();z++) {
            writer.beginObject();
            serialiseMetadata(r.getCell(z));
            if (r.getCell(z) instanceof TitleCell) writer.writeString("@type","TitleCell");
            else if (r.getCell(z) instanceof DataCell) writer.writeString("@type","DataCell");
            if (z!=r.getNoCells()-1) writer.writeName("dct:hasNextSubdivision");
          }
          for (int z=0; z < r.getNoCells();z++) writer.endObject();
          if (i!=g.getNoRows()-1) writer.writeName("dct:hasNextSubdivision");
        }
        for (int i=0; i < g.getNoRows();i++) writer.endObject();
    }

    

    private static void serialiseInlineItem(InlineItem i,boolean needType) {
      LOGGER.trace("Serialising "+i);
      if (i instanceof RASEBox) {
        RASEBox box = (RASEBox) i;
        if (needType) {
          writer.writeName("@type").beginArray();
          writer.writeString("aec3po:CheckStatement");
          if (box.getType() == RASEBox.REQUIREMENT_SECTION) writer.writeString("aec3po:Requirement");
          else if (box.getType() == RASEBox.APPLICATION_SECTION) writer.writeString("aec3po:Application");
          else if (box.getType() == RASEBox.EXCEPTION_SECTION) writer.writeString("aec3po:Exception");
          else if (box.getType() == RASEBox.SELECTION_SECTION) writer.writeString("aec3po:Selection");
          writer.endArray();
         
        } else {
          if (box.getType() == RASEBox.REQUIREMENT_SECTION) writer.writeString("@type","aec3po:Requirement");
          else if (box.getType() == RASEBox.APPLICATION_SECTION) writer.writeString("@type","aec3po:Application");
          else if (box.getType() == RASEBox.EXCEPTION_SECTION) writer.writeString("@type","aec3po:Exception");
          else if (box.getType() == RASEBox.SELECTION_SECTION) writer.writeString("@type","aec3po:Selection");
        }
        writer.writeString("@id",box.getId());
        writer.writeName("dct:hasFirstPart");
        for (int x=0; x < box.getNoSubItems();x++) {
          writer.beginObject();
          serialiseInlineItem(box.getSubItem(x),true);
          if (x!=box.getNoSubItems()-1) writer.writeName("dct:hasNextSubdivision");
        }
        for (int x=0; x < box.getNoSubItems();x++) writer.endObject();
      }
      else if (i instanceof RASETag) {
        RASETag tag = (RASETag) i;
        if (needType) {
            writer.writeName("@type").beginArray();
            writer.writeString("aec3po:CheckStatement");
            if (tag.getType() == RASETag.REQUIREMENT) writer.writeString("aec3po:Requirement");
            else if (tag.getType() == RASETag.APPLICATION) writer.writeString("aec3po:Application");
            else if (tag.getType() == RASETag.EXCEPTION) writer.writeString("aec3po:Exception");
            else if (tag.getType() == RASETag.SELECTION) writer.writeString("aec3po:Selection");
            writer.endArray();
        } else {
          if (tag.getType() == RASETag.REQUIREMENT) writer.writeString("@type","aec3po:Requirement");
          else if (tag.getType() == RASETag.APPLICATION) writer.writeString("@type","aec3po:Application");
          else if (tag.getType() == RASETag.EXCEPTION) writer.writeString("@type","aec3po:Exception");
          else if (tag.getType() == RASETag.SELECTION) writer.writeString("@type","aec3po:Selection");
        }
        writer.writeString("aec3po:asText",tag.getBody());
        writer.writeString("@id",tag.getId());
      } 
      else if (i instanceof InlineString) {
        InlineString str = (InlineString) i;
        writer.writeString("aec3po:asText",str.generateText());
        if (needType) writer.writeString("@type","aec3po:Statement");
        writer.writeString("@id",GuidHelper.generateGuid());
      }
    }

    private static String mapMetaData(String inName) {
      switch(inName) {
        case "dcterms:identifier":
          return "@id";
        case "raseId":
          return "@id";
        case "raseType":
          return null;
        case "numbered":
          return null;
        case "aec3po:caption":
          return "hasCaption";
        case "dcterms:title":
          return "dct:hasTitle";
        case "dcterms:modified":
          return "dct:modified";
        case "dcterms:dateCreated":
          return "dct:issued";
        case "dcterms:language":
          return "dct:language";
        case "dcterms:relation":
          return "dct:relation";
        case "caption":
          return "aec3po:caption";
        case "dcterms:type":
          return "dct:type";
        case "dcterms:coverage.spatial":
          return "dct:coverage";
        case "dcterms:coverage.temporal":
          return "dct:coverage";
        case "dcterms:subject":
          return "dct:subject";
        case "dcterms:sector":
          return "dct:sector";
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
            if (newName.equals("@id")) hasId=true;
          }
        }
        if (!hasId) writer.writeString("@id",GuidHelper.generateGuid());

    }

}
